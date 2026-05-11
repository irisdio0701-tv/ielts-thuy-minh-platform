import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { ok } from "@/lib/apiResponse";
import { listContentForWorkflow } from "@/modules/review/contentDbWorkflow";
import { evaluateContentPublishGate } from "@/modules/review/publishGate";

export async function GET() {
  const auth = requireAnyRole(["teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const content = await listContentForWorkflow({ take: 50 });
  const evaluatedContent = content.map((item) => ({
    id: item.id,
    title: item.title,
    skill: item.skill,
    status: item.publicationStatus,
    gate: evaluateContentPublishGate(item),
  }));
  const blocked = evaluatedContent.filter((item) => !item.gate.canPublish).length;

  return NextResponse.json(
    ok({
      source: "database_content_publish_gate",
      summary: {
        evaluated: evaluatedContent.length,
        blocked,
        publishable: evaluatedContent.length - blocked,
      },
      evaluatedContent,
      empty_state:
        evaluatedContent.length === 0 ? "No persisted content items are available for publish-gate audit yet." : null,
    }),
  );
}
