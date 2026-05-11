import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { ok } from "@/lib/apiResponse";
import { getEnterpriseOperationsSummary } from "@/modules/ops/productionOpsDb";

export async function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const summary = await getEnterpriseOperationsSummary();
  return NextResponse.json(
    ok({
      ...summary,
      message: "Enterprise operations are computed from persisted governance, consent, integration, and QA records.",
    }),
  );
}
