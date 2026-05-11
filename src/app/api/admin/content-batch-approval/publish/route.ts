import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { evaluateContentPublishGate } from "@/modules/review/publishGate";
import { toWorkflowContentItem } from "@/modules/review/contentDbWorkflow";

export async function POST(request: Request) {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => ({}));
  const ids = Array.isArray(body.ids) ? body.ids.filter((id: unknown) => typeof id === "string") : [];
  const confirmation = String(body.confirmation || "");
  if (!/passed automated QA/i.test(confirmation)) {
    return NextResponse.json(fail("BATCH_CONFIRMATION_REQUIRED", "Batch publishing requires the automated QA confirmation text."), { status: 400 });
  }

  const items = await prisma.contentItem.findMany({
    where: {
      publicationStatus: "ready_for_publish",
      ...(ids.length ? { id: { in: ids } } : {}),
    },
    take: Math.min(ids.length || 500, 500),
    select: {
      id: true,
      contentType: true,
      skill: true,
      title: true,
      topic: true,
      difficulty: true,
      questionType: true,
      publicationStatus: true,
      reviewStatus: true,
      sourceType: true,
      sourceStatus: true,
      sourceAssetId: true,
      evidenceJson: true,
      similarityScore: true,
      copyrightRiskScore: true,
      payloadJson: true,
    },
  });

  const blocked = [] as Array<{ id: string; blockers: string[] }>;
  const publishable = [] as typeof items;
  for (const item of items) {
    const gate = evaluateContentPublishGate(toWorkflowContentItem(item));
    if (!gate.canPublish) blocked.push({ id: item.id, blockers: gate.blockers.map((blocker) => blocker.label) });
    else publishable.push(item);
  }

  if (blocked.length) {
    return NextResponse.json(fail("BATCH_PUBLISH_GATE_BLOCKED", `${blocked.length} item(s) failed backend publish guards.`), { status: 409 });
  }

  const now = new Date();
  const result = await prisma.$transaction(async (tx) => {
    const updated = [] as Array<{ id: string }>;
    for (const item of publishable) {
      const row = await tx.contentItem.update({
        where: { id: item.id },
        data: {
          publicationStatus: "published",
          reviewStatus: "published",
          batchApprovedBy: auth.userId,
          batchApprovedAt: now,
          publishedBy: auth.userId,
          publishedAt: now,
          publishBlocked: false,
          publishBlockReason: null,
        },
        select: { id: true },
      });
      updated.push(row);
      await tx.contentReviewLog.create({ data: { contentId: item.id, reviewerId: auth.userId, action: "batch_published", note: "Batch published after automated QA and admin confirmation." } });
      await tx.contentAuditLog.create({
        data: {
          contentId: item.id,
          actorId: auth.userId,
          actionType: "batch_published",
          oldStatus: item.publicationStatus,
          newStatus: "published",
          note: "Batch published after automated QA and admin confirmation.",
          payloadJson: JSON.stringify({ confirmation, batchApprovedAt: now.toISOString() }),
        },
      });
    }
    return updated;
  });

  return NextResponse.json(ok({ published: result.length, ids: result.map((item) => item.id), blocked }));
}
