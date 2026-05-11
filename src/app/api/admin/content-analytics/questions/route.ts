import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { ok } from "@/lib/apiResponse";
import { listContentForWorkflow } from "@/modules/review/contentDbWorkflow";
import { evaluateContentPublishGate } from "@/modules/review/publishGate";

export async function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const items = await listContentForWorkflow({ take: 100 });
  return NextResponse.json(
    ok({
      source: "database_publish_gate",
      total: items.length,
      items: items.map((item) => ({
        id: item.id,
        title: item.title,
        skill: item.skill,
        questionType: item.questionType,
        publicationStatus: item.publicationStatus,
        reviewStatus: item.reviewStatus,
        gate: evaluateContentPublishGate(item),
      })),
      empty_state: items.length === 0 ? "No persisted content items are available for content analytics yet." : null,
    }),
  );
}
