import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getContentForWorkflow, persistContentStatus } from "@/modules/review/contentDbWorkflow";
import { evaluateContentPublishGate } from "@/modules/review/publishGate";
import type { ContentItem } from "@/modules/shared/types";

async function resolveContent(body: Record<string, unknown>): Promise<ContentItem | null> {
  const contentId = typeof body.contentId === "string" ? body.contentId : typeof body.id === "string" ? body.id : "";
  const persisted = contentId ? await getContentForWorkflow(contentId) : null;
  if (persisted) return persisted;
  if (typeof body.id === "string" && typeof body.skill === "string" && typeof body.payload === "object" && body.payload) {
    return body as unknown as ContentItem;
  }
  return null;
}

export async function POST(request: Request) {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const content = await resolveContent(body);
  if (!content) {
    return NextResponse.json(fail("CONTENT_NOT_FOUND", "Submit contentId or a complete content record."), { status: 404 });
  }

  const proposed = { ...content, publicationStatus: "approved", reviewStatus: "approved" } as ContentItem;
  const gate = evaluateContentPublishGate(proposed);
  if (!gate.canPublish) {
    return NextResponse.json(
      fail(
        "CONTENT_QA_APPROVAL_BLOCKED",
        `Approval blocked by ${gate.blockers.length} production-readiness requirement(s).`,
      ),
      { status: 409 },
    );
  }

  const transition =
    typeof body.contentId === "string" || typeof body.id === "string"
      ? await persistContentStatus({
          id: content.id,
          nextStatus: "approved",
          actorId: auth.userId,
          note: "Approved after content QA review.",
        })
      : null;

  return NextResponse.json(
    ok({
      transition,
      publishBlocked: false,
      publishGate: gate,
      approvedBy: auth.userId,
      approvedAt: new Date().toISOString(),
    }),
  );
}
