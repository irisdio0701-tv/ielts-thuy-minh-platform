import { NextRequest, NextResponse } from "next/server";
import { assertAIRequestAllowed } from "@/lib/ai/rateLimit";
import { OpenAIScoringProvider } from "@/lib/ai/scoring/openaiScoringProvider";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getQuestionById } from "@/modules/question-bank/ieltsQuestionBank";
import { aiErrorResponse, jsonBody, requestIp } from "../../_utils";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await jsonBody<{
      questionId?: string;
      skillType?: string;
      question?: string;
      correctAnswer?: string;
      studentAnswer?: string;
      passageOrTranscript?: string;
    }>(request);
    const sourceQuestion = body.questionId ? getQuestionById(decodeURIComponent(body.questionId)) : null;
    const question = String(body.question || sourceQuestion?.question || "").trim();
    const correctAnswer = String(body.correctAnswer || sourceQuestion?.answer || "").trim();
    const studentAnswer = String(body.studentAnswer || "").trim();
    const serverEvidence = sourceQuestion?.skill === "listening"
      ? sourceQuestion.audioScript
      : sourceQuestion?.passage;
    const passageOrTranscript = [serverEvidence, body.passageOrTranscript]
      .map((value) => String(value || "").trim())
      .filter(Boolean)
      .join("\n\n");
    const skillType = body.skillType === "listening" ? "listening" : "reading";

    if (!question || !correctAnswer) {
      return NextResponse.json({
        ok: false,
        error: {
          code: "missing_objective_scoring_input",
          message: "question and correctAnswer are required.",
        },
      }, { status: 400 });
    }

    assertAIRequestAllowed({
      userId: auth.userId,
      ip: requestIp(request),
      inputChars: question.length + correctAnswer.length + studentAnswer.length + passageOrTranscript.length,
    });

    const scoring = new OpenAIScoringProvider();
    const result = await scoring.explainAnswer({
      userId: auth.userId,
      question,
      correctAnswer,
      studentAnswer,
      passageOrTranscript,
      skillType,
    });

    return NextResponse.json({ ok: true, result });
  } catch (error) {
    return aiErrorResponse(error);
  }
}
