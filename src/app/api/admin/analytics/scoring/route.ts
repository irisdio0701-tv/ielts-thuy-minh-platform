import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { ok } from "@/lib/apiResponse";
import { getPersistedScoringAnalytics } from "@/modules/analytics/analyticsDb";

export async function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const analytics = await getPersistedScoringAnalytics();
  return NextResponse.json(
    ok({
      ...analytics,
      empty_state:
        analytics.writingAnalytics.submissions === 0 &&
        analytics.speakingAnalytics.submissions === 0 &&
        analytics.scoringAudit.total === 0
          ? "No persisted scoring analytics are available yet."
          : null,
    }),
  );
}
