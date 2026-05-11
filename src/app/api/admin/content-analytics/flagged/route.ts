import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { ok } from "@/lib/apiResponse";
import { listContentForWorkflow } from "@/modules/review/contentDbWorkflow";
import { evaluateContentPublishGate } from "@/modules/review/publishGate";

export async function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const items = await listContentForWorkflow({ take: 100 });
  const flagged = items
    .map((item) => ({ item, gate: evaluateContentPublishGate(item) }))
    .filter(({ gate }) => gate.blockers.length > 0 || gate.warnings.length > 0)
    .map(({ item, gate }) => ({
      contentId: item.id,
      title: item.title,
      skill: item.skill,
      publicationStatus: item.publicationStatus,
      blockers: gate.blockers,
      warnings: gate.warnings,
    }));

  return NextResponse.json(ok({ source: "database_publish_gate", total: flagged.length, items: flagged }));
}
