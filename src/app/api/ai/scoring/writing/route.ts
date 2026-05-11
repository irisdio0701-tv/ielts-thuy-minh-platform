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
    const body = await jsonBody<{ taskType?: string; prompt?: string; responseText?: string; targetExam?: "IELTS" | "PTE"; attemptId?: string; questionId?: string }>(request);
    const responseText = String(body.responseText || "").trim();
    const prompt = String(body.prompt || "").trim();
    if (!responseText || !prompt) return NextResponse.json({ ok: false, error: { code: "missing_writing_input", message: "prompt and responseText are required." } }, { status: 400 });
    assertAIRequestAllowed({ userId: auth.userId, ip: requestIp(request), inputChars: prompt.length + responseText.length });
    const scoring = new OpenAIScoringProvider();
    const result = await scoring.scoreWriting({ userId: auth.userId, taskType: body.taskType || "IELTS Writing", prompt, responseText, targetExam: body.targetExam });
    try {
      await prisma.aIScoringResult.create({
        data: {
          userId: auth.userId,
          attemptId: body.attemptId || null,
          questionId: body.questionId || null,
          skillType: "writing",
          provider: "openai",
          model: process.env.OPENAI_SCORING_MODEL || "gpt-5.5",
          rawScore: result.overallScore,
          normalizedScore: result.overallScore,
          subScoresJson: JSON.stringify(result.subScores),
          feedbackJson: JSON.stringify(result),
          transcript: null,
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
