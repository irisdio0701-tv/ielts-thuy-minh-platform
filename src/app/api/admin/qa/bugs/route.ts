import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { fail, ok } from "@/lib/apiResponse";
import { createBugTriageTicket, getBugTriageTickets } from "@/modules/ops/productionOpsDb";

export async function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const openBugs = await getBugTriageTickets();
  return NextResponse.json(ok({
    openBugs,
    source: "production_bug_store",
    empty_state: openBugs.length === 0 ? "No persisted bug records are available yet." : null,
  }));
}

export async function POST(request: Request) {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const severity = typeof body.severity === "string" ? body.severity.trim() : "P2";
  if (!title) return NextResponse.json(fail("INVALID_BUG_TITLE", "Bug title is required."), { status: 400 });
  const bug = await createBugTriageTicket({
    title,
    severity,
    status: typeof body.status === "string" ? body.status : "open",
    owner: typeof body.owner === "string" ? body.owner : undefined,
    source: typeof body.source === "string" ? body.source : "admin_api",
  });
  if (bug) return NextResponse.json(ok({ bug, source: "production_bug_store" }), { status: 201 });
  return NextResponse.json(fail("BUG_TRIAGE_SAVE_FAILED", "The bug triage record could not be saved. Verify database migrations and retry."), { status: 503 });
}
