import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { ok } from "@/lib/apiResponse";
import { getMlopsDatasets } from "@/modules/ops/productionOpsDb";

export async function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const datasets = await getMlopsDatasets();
  return NextResponse.json(ok({
    datasets,
    source: "production_mlops_store",
    empty_state: datasets.length === 0 ? "No persisted MLOps datasets are available yet." : null,
  }));
}
