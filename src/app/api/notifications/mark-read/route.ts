import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { markCurrentUserNotificationRead } from "@/modules/ops/productionOpsDb";

export async function POST(request: Request) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const notificationId = typeof body.notificationId === "string" ? body.notificationId.trim() : "";
  if (!notificationId) {
    return NextResponse.json({ ok: false, error: "INVALID_NOTIFICATION_ID", message: "notificationId is required." }, { status: 400 });
  }

  const result = await markCurrentUserNotificationRead(notificationId);
  if (result && typeof result === "object" && "count" in result) return NextResponse.json({ ok: true, updated: result.count });
  return NextResponse.json({ ok: false, error: "NOTIFICATION_UPDATE_FAILED", message: "The notification could not be marked as read. Verify database migrations and retry." }, { status: 503 });
}
