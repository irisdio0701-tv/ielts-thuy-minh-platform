import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getPersistedRemaining280Summary } from "@/modules/remaining-audit/remainingAuditDb";

export async function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  return NextResponse.json(await getPersistedRemaining280Summary());
}
