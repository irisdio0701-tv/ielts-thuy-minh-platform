import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";

export async function POST(request: Request) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const events = Array.isArray(body.events) ? body.events : [];
  if (events.length === 0 || events.length > 50) {
    return NextResponse.json(fail("INVALID_ANALYTICS_BATCH", "Batch analytics requires 1 to 50 events."), {
      status: 400,
    });
  }

  return NextResponse.json(
    ok({
      accepted: events.length,
      userId: auth.userId,
      persistence: "in_memory_ingest_acknowledgement",
      message: "Analytics batch received. Configure a production analytics sink before relying on persisted analytics.",
      receivedAt: new Date().toISOString(),
    }),
    { status: 202 },
  );
}
