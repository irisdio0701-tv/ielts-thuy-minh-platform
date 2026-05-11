import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getQuestionById } from "@/modules/question-bank/ieltsQuestionBank";
import { buildReadingReview } from "@/modules/reading/readingReviewService";

function buildParagraphMap(passageText: string) {
  return Object.fromEntries(
    passageText.split(/\n\s*\n/).map((paragraph, index) => {
      const paragraphId = String.fromCharCode(65 + index);
      return [paragraphId, paragraph.replace(/^Paragraph\s+[A-Z]:\s*/i, "").trim()];
    }),
  );
}

export async function POST(request: Request) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => ({}));
  const questionId = String(body.questionId || body.question_id || "").trim();
  const studentAnswer = String(body.answer ?? "").trim();

  if (!questionId) {
    return NextResponse.json(fail("QUESTION_ID_REQUIRED", "A Reading questionId is required."), { status: 400 });
  }

  if (!studentAnswer) {
    return NextResponse.json(fail("ANSWER_REQUIRED", "Submit an answer before requesting Reading feedback."), {
      status: 400,
    });
  }

  const question = getQuestionById(questionId);
  if (!question || question.skill !== "reading") {
    return NextResponse.json(fail("READING_QUESTION_NOT_FOUND", "Reading question not found."), { status: 404 });
  }

  if (!question.passage) {
    return NextResponse.json(
      fail("READING_PASSAGE_REQUIRED", "This Reading question is blocked until a passage is linked."),
      { status: 409 },
    );
  }

  const review = buildReadingReview(
    {
      questionId: question.id,
      passageId: `${question.id}_PASSAGE`,
      module: "Academic",
      questionType: question.type,
      questionText: question.question,
      correctAnswer: question.answer,
      acceptableAnswers: question.alternatives,
      paragraphReference: question.blueprint,
    },
    {
      passageId: `${question.id}_PASSAGE`,
      title: question.passageTitle || question.topic,
      passageText: question.passage,
      paragraphs: buildParagraphMap(question.passage),
    },
    studentAnswer,
  );

  return NextResponse.json(ok(review));
}
