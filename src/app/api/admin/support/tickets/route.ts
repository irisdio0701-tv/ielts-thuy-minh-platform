import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { ok } from "@/lib/apiResponse";
import { getSupportTicketsForCurrentScope } from "@/modules/ops/productionOpsDb";

export async function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const tickets = await getSupportTicketsForCurrentScope();
  return NextResponse.json(ok({
    tickets,
    source: "production_support_store",
    empty_state: tickets.length === 0 ? "No persisted support tickets are available yet." : null,
  }));
}
