import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { ok } from "@/lib/apiResponse";
import { getMlopsEngineVersions, getMlopsEvaluationRuns } from "@/modules/ops/productionOpsDb";

export async function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const [engineVersions, evaluationRuns] = await Promise.all([getMlopsEngineVersions(), getMlopsEvaluationRuns()]);
  return NextResponse.json(ok({
    engineVersions,
    evaluationRuns,
    source: "production_scoring_engine_store",
    empty_state: engineVersions.length === 0 && evaluationRuns.length === 0 ? "No persisted scoring engine evaluations are available yet." : null,
  }));
}
