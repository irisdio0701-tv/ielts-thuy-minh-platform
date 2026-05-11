import { NextRequest, NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import {
  buildAnswerKey,
  readAnswerKeyReviewStore,
  saveAnswerKeyReviewDecision,
  validateAnswerKey,
  type VerificationStatus,
} from "@/modules/question-bank/answerKeySystem";
import { getQuestionById } from "@/modules/question-bank/ieltsQuestionBank";

const allowedStatuses = new Set<VerificationStatus>([
  "needs_review",
  "teacher_verified",
  "admin_approved",
  "published",
  "rejected",
]);

export async function GET(request: NextRequest) {
  const auth = requireAnyRole(["teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const questionId = request.nextUrl.searchParams.get("question_id");
  if (!questionId) {
    const store = readAnswerKeyReviewStore();
    return NextResponse.json({
      ok: true,
      reviewedCount: Object.keys(store.overrides).length,
      recentLogs: store.logs.slice(0, 50),
    });
  }

  const question = getQuestionById(questionId);
  if (!question) return NextResponse.json({ error: "Question not found." }, { status: 404 });

  const key = buildAnswerKey(question);
  return NextResponse.json({
    ok: true,
    question,
    key,
    validation: validateAnswerKey(question, key),
  });
}

export async function POST(request: NextRequest) {
  const auth = requireAnyRole(["teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => ({}));
  const questionId = String(body.question_id || "");
  const status = String(body.status || "") as VerificationStatus;

  if (!questionId || !allowedStatuses.has(status)) {
    return NextResponse.json(
      { error: "question_id and a valid review status are required." },
      { status: 400 },
    );
  }

  if (["admin_approved", "published"].includes(status) && !["admin", "super_admin"].includes(auth.role)) {
    return NextResponse.json({ error: "Only admin users can approve or publish answer keys." }, { status: 403 });
  }

  const question = getQuestionById(questionId);
  if (!question) return NextResponse.json({ error: "Question not found." }, { status: 404 });

  const saved = saveAnswerKeyReviewDecision({
    question_id: questionId,
    status,
    reviewer_id: auth.userId,
    reviewer_role: auth.role,
    comment: body.comment ? String(body.comment) : undefined,
    correct_answer: body.correct_answer,
    accepted_answers: Array.isArray(body.accepted_answers) ? body.accepted_answers.map(String) : undefined,
    explanation: body.explanation ? String(body.explanation) : undefined,
    internal_reviewer_note: body.internal_reviewer_note ? String(body.internal_reviewer_note) : undefined,
  });

  const key = buildAnswerKey(question);
  return NextResponse.json({
    ok: true,
    saved,
    key,
    validation: validateAnswerKey(question, key),
  });
}
