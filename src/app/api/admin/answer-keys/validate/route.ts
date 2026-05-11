import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { buildAnswerKey, validateAnswerKey } from "@/modules/question-bank/answerKeySystem";
import { getQuestionById } from "@/modules/question-bank/ieltsQuestionBank";

export async function POST(request: Request) { const auth = requireAnyRole(["admin", "super_admin"]); if (!auth.ok) return auth.response;
  const body = await request.json().catch(() => ({}));
  const question = body.question_id ? getQuestionById(body.question_id) : null;
  if (!question) return NextResponse.json({ error: "Question not found" }, { status: 404 });
  const key = buildAnswerKey(question);
  return NextResponse.json({ key, validation: validateAnswerKey(question, key) });
}

