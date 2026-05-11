import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { createPersistedAnalyticsSnapshot } from "@/modules/analytics/analyticsDb";

export async function POST(request: Request) {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const result = await createPersistedAnalyticsSnapshot({
    snapshotType: typeof body.snapshotType === "string" ? body.snapshotType : "platform_health",
    scope: typeof body.scope === "string" ? body.scope : "platform",
    scopeId: typeof body.scopeId === "string" ? body.scopeId : null,
    dateRangeStart: typeof body.dateRangeStart === "string" ? body.dateRangeStart : null,
    dateRangeEnd: typeof body.dateRangeEnd === "string" ? body.dateRangeEnd : null,
    createdBy: auth.userId,
  });

  if (!result) {
    return NextResponse.json(
      fail("ANALYTICS_SNAPSHOT_STORE_NOT_MIGRATED", "Analytics snapshot storage is not migrated yet. Run Prisma migrations before creating snapshots."),
      { status: 503 },
    );
  }

  return NextResponse.json(ok({ source: "production_analytics_snapshot_store", ...result }), { status: 201 });
}
