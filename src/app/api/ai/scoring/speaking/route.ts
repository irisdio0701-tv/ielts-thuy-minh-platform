import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { assertAIRequestAllowed } from "@/lib/ai/rateLimit";
import { OpenAIScoringProvider } from "@/lib/ai/scoring/openaiScoringProvider";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { aiErrorResponse, jsonBody, requestIp } from "../../_utils";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  try {
    const body = await jsonBody<{ questionText?: string; transcript?: string; durationSeconds?: number; targetExam?: "IELTS" | "PTE"; attemptId?: string; questionId?: string }>(request);
    const transcript = String(body.transcript || "").trim();
    const questionText = String(body.questionText || "").trim();
    if (!transcript || !questionText) return NextResponse.json({ ok: false, error: { code: "missing_speaking_input", message: "questionText and transcript are required. Use /api/ai/audio/transcribe first if you only have audio." } }, { status: 400 });
    assertAIRequestAllowed({ userId: auth.userId, ip: requestIp(request), inputChars: transcript.length + questionText.length });
    const scoring = new OpenAIScoringProvider();
    const result = await scoring.scoreSpeaking({ userId: auth.userId, questionText, transcript, durationSeconds: body.durationSeconds, targetExam: body.targetExam });
    try {
      await prisma.aIScoringResult.create({
        data: {
          userId: auth.userId,
          attemptId: body.attemptId || null,
          questionId: body.questionId || null,
          skillType: "speaking",
          provider: "openai",
          model: process.env.OPENAI_SCORING_MODEL || "gpt-5.5",
          rawScore: result.overallScore,
          normalizedScore: result.overallScore,
          subScoresJson: JSON.stringify(result.subScores),
          feedbackJson: JSON.stringify(result),
          transcript: result.transcript || transcript,
          confidence: result.confidence,
          status: "completed",
        },
      });
    } finally {
      await prisma.$disconnect();
    }
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    return aiErrorResponse(error);
  }
}
