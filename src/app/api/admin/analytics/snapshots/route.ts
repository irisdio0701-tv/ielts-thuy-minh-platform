import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { ok } from "@/lib/apiResponse";
import { getPersistedAnalyticsSnapshots } from "@/modules/analytics/analyticsDb";

export async function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const data = await getPersistedAnalyticsSnapshots();
  return NextResponse.json(
    ok({
      ...data,
      source: "analytics_snapshot_store",
      empty_state:
        data.snapshots.length === 0 && data.adminSnapshots.length === 0 && data.teacherSnapshots.length === 0
          ? "No persisted analytics snapshots are available yet."
          : null,
    }),
  );
}
