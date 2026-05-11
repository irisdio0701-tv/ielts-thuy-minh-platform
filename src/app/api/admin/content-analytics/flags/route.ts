import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { ok } from "@/lib/apiResponse";
import { listContentForWorkflow } from "@/modules/review/contentDbWorkflow";
import { evaluateContentPublishGate } from "@/modules/review/publishGate";

export async function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const items = await listContentForWorkflow({ take: 100 });
  const flags = items.flatMap((item) => {
    const gate = evaluateContentPublishGate(item);
    return [...gate.blockers, ...gate.warnings].map((flag) => ({
      contentId: item.id,
      title: item.title,
      skill: item.skill,
      flag,
    }));
  });

  return NextResponse.json(ok({ source: "database_publish_gate", total: flags.length, flags }));
}
