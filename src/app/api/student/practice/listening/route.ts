import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { buildListeningReview } from "@/modules/listening/listeningEngine";
import { getQuestionById } from "@/modules/question-bank/ieltsQuestionBank";

export async function POST(request: Request) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => ({}));
  const questionId = String(body.questionId || body.question_id || "").trim();
  const studentAnswer = String(body.answer ?? "").trim();

  if (!questionId) {
    return NextResponse.json(fail("QUESTION_ID_REQUIRED", "A Listening questionId is required."), { status: 400 });
  }

  if (!studentAnswer) {
    return NextResponse.json(fail("ANSWER_REQUIRED", "Submit an answer before requesting Listening feedback."), {
      status: 400,
    });
  }

  const question = getQuestionById(questionId);
  if (!question || question.skill !== "listening") {
    return NextResponse.json(fail("LISTENING_QUESTION_NOT_FOUND", "Listening question not found."), { status: 404 });
  }

  if (!question.audioPath || question.audioStatus !== "available") {
    return NextResponse.json(
      fail("LISTENING_AUDIO_NOT_PUBLISHED", "This Listening question is blocked until verified audio is available."),
      { status: 409 },
    );
  }

  const review = buildListeningReview(
    {
      questionId: question.id,
      questionType: question.type,
      questionText: question.question,
      correctAnswer: question.answer,
      acceptableAnswers: question.alternatives,
      transcriptEvidence: question.audioScript,
    },
    studentAnswer,
  );

  return NextResponse.json(
    ok({
      ...review,
      transcriptVisible: true,
      answerKeyVisible: true,
      visibilityReason: "Feedback is released only after submission in practice mode.",
    }),
  );
}
