import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getPersistedRemaining280Records } from "@/modules/remaining-audit/remainingAuditDb";

export async function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const stages = await getPersistedRemaining280Records();
  return NextResponse.json({
    count: stages.length,
    stages,
    source: "production_remaining_stage_audit_store",
    empty_state: stages.length === 0 ? "No persisted remaining-stage audit records are available yet." : null,
  });
}
