import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { ok } from "@/lib/apiResponse";
import { getEnterpriseOperationsSummary } from "@/modules/ops/productionOpsDb";

export async function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const summary = await getEnterpriseOperationsSummary();
  return NextResponse.json(ok({
    source: "production_database",
    items: summary.integrations,
    total: summary.integrations.length,
    active: summary.governance.activeIntegrations,
    message: summary.integrations.length ? "Production integration records loaded from the database." : "No production integrations are configured yet. Add provider credentials and audit rules before enabling integrations.",
  }));
}
