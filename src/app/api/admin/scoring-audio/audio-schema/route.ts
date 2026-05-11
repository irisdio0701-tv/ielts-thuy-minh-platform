import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { audioItemAnswerKeySchema, getPersistedAudioAnswerKeyRecords } from "@/modules/scoring-audio/scoringAudioDb";

export async function GET() {
  const auth = requireAnyRole(["teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const records = await getPersistedAudioAnswerKeyRecords(100);
  return NextResponse.json({
    schema: audioItemAnswerKeySchema,
    records,
    signedUrlPolicy: "Private student audio must use signed URLs.",
    source: "production_audio_answer_key_store",
    empty_state: records.length === 0 ? "No persisted audio answer-key records are available yet." : null,
  });
}
