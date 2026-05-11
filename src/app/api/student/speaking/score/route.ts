import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { scoreSpeakingAttempt } from "@/modules/speaking/speakingScoringEngine";

const allowedParts = new Set(["part_1", "part_2", "part_3"]);

export async function POST(request: Request) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => ({}));
  const attemptId = String(body.attemptId || "").trim();
  const part = String(body.part || "").trim();
  const questionText = String(body.questionText || "").trim();
  const transcript = String(body.transcript || "").trim();
  const durationSeconds = Number(body.durationSeconds);
  const topicKeywords = Array.isArray(body.topicKeywords) ? body.topicKeywords.map(String) : [];

  if (!attemptId) {
    return NextResponse.json(fail("ATTEMPT_ID_REQUIRED", "A speaking attemptId is required."), { status: 400 });
  }

  if (!allowedParts.has(part)) {
    return NextResponse.json(fail("SPEAKING_PART_INVALID", "part must be part_1, part_2, or part_3."), {
      status: 400,
    });
  }

  if (!questionText || !transcript) {
    return NextResponse.json(
      fail("SPEAKING_INPUT_REQUIRED", "questionText and transcript are required before scoring."),
      { status: 400 },
    );
  }

  if (transcript.split(/\s+/).filter(Boolean).length < 8) {
    return NextResponse.json(
      fail("SPEAKING_TRANSCRIPT_TOO_SHORT", "Transcript is too short for a reliable IELTS-style estimate."),
      { status: 422 },
    );
  }

  if (Number.isFinite(durationSeconds) && (durationSeconds < 5 || durationSeconds > 600)) {
    return NextResponse.json(fail("SPEAKING_DURATION_INVALID", "durationSeconds must be between 5 and 600."), {
      status: 400,
    });
  }

  const result = scoreSpeakingAttempt(
    {
      attemptId,
      part: part as "part_1" | "part_2" | "part_3",
      questionText,
      transcript,
      durationSeconds: Number.isFinite(durationSeconds) ? durationSeconds : undefined,
      audioQuality: body.audioQuality,
    },
    topicKeywords,
  );

  return NextResponse.json(
    ok({
      ...result,
      scoredBy: "deterministic_transcript_estimator",
      studentId: auth.userId,
      privacyNote: "Pronunciation remains unscored unless a usable audio quality signal is attached.",
    }),
  );
}
