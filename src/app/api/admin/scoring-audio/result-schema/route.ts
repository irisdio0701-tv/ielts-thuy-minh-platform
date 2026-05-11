import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getPersistedScoringResultAuditRecords, scoringResultSchema } from "@/modules/scoring-audio/scoringAudioDb";

export async function GET() {
  const auth = requireAnyRole(["teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const records = await getPersistedScoringResultAuditRecords(100);
  return NextResponse.json({
    scoreLabel: "Estimated IELTS-style Band",
    schema: scoringResultSchema,
    records,
    source: "production_scoring_result_store",
    empty_state: records.length === 0 ? "No persisted scoring-result records are available yet." : null,
  });
}
