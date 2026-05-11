import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";

export async function POST(request: Request) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const eventName = typeof body.eventName === "string" ? body.eventName.trim() : "";
  if (!eventName) {
    return NextResponse.json(fail("INVALID_ANALYTICS_EVENT", "Analytics events require eventName."), { status: 400 });
  }

  return NextResponse.json(
    ok({
      accepted: true,
      eventName,
      userId: auth.userId,
      persistence: "in_memory_ingest_acknowledgement",
      message: "Analytics event received. Configure a production analytics sink before relying on persisted analytics.",
      receivedAt: new Date().toISOString(),
    }),
    { status: 202 },
  );
}
