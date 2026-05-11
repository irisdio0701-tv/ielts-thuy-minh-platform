import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { ok } from "@/lib/apiResponse";
import { getQaExecutionSummary } from "@/modules/ops/productionOpsDb";

export async function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const summary = await getQaExecutionSummary();
  return NextResponse.json(ok({
    ...summary,
    source: "production_qa_store",
    empty_state: summary.qaSuites.length === 0 && summary.uatScripts.length === 0 && summary.bugTriageSeverities.length === 0 ? "No persisted QA execution records are available yet." : null,
  }));
}
