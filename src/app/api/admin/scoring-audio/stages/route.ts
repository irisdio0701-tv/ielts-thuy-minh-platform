import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getPersistedScoringAudioSummary } from "@/modules/scoring-audio/scoringAudioDb";
export async function GET() { const auth = requireAnyRole(["admin", "super_admin"]); if (!auth.ok) return auth.response; const summary = await getPersistedScoringAudioSummary(); return NextResponse.json({ count: summary.totalRecords, stages: [], summary, source: summary.source, empty_state: summary.empty_state }); }
