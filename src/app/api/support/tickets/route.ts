import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { createSupportTicketForCurrentUser, getSupportTicketsForCurrentScope } from "@/modules/ops/productionOpsDb";

export async function GET() {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const items = await getSupportTicketsForCurrentScope();

  return NextResponse.json(ok({
    items,
    source: "production_support_store",
    emptyState: items.length === 0 ? "No persisted support tickets are available yet." : null,
  }));
}

export async function POST(request: Request) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const subject = typeof body.subject === "string" ? body.subject.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!subject || !message) {
    return NextResponse.json(fail("INVALID_SUPPORT_TICKET", "Support tickets require subject and message."), { status: 400 });
  }

  const ticket = await createSupportTicketForCurrentUser({
    subject,
    message,
    category: typeof body.category === "string" ? body.category : "general",
    priority: typeof body.priority === "string" ? body.priority : "normal",
  });
  if (ticket) return NextResponse.json(ok({ ticket, source: "production_support_store" }), { status: 201 });
  return NextResponse.json(fail("SUPPORT_TICKET_SAVE_FAILED", "The support ticket could not be saved. Verify database migrations and retry."), { status: 503 });
}
