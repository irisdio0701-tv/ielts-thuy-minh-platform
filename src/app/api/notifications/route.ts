import { NextResponse } from "next/server";
import { ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getNotificationMessagesForCurrentUser } from "@/modules/ops/productionOpsDb";

export async function GET() {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const items = await getNotificationMessagesForCurrentUser();

  return NextResponse.json(ok({
    source: "production_notification_store",
    items,
    empty_state: items.length === 0 ? "No persisted notifications are available for the current user." : null,
  }));
}
