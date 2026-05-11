import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { ok } from "@/lib/apiResponse";
import { getPersistedCalibrationSummary } from "@/modules/analytics/analyticsDb";

export async function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const summary = await getPersistedCalibrationSummary();
  return NextResponse.json(
    ok({
      ...summary,
      empty_state: summary.totalRecords === 0 ? "No persisted AI-versus-teacher calibration records are available yet." : null,
    }),
  );
}
