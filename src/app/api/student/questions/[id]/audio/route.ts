import { NextRequest, NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getQuestionById } from "@/modules/question-bank/ieltsQuestionBank";

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } },
) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const question = getQuestionById(decodeURIComponent(params.id));

  if (!question || question.skill !== "listening") {
    return NextResponse.json({ error: "Listening question not found." }, { status: 404 });
  }

  if (!question.audioPath || question.audioStatus !== "available") {
    return NextResponse.json(
      { error: "Listening audio is not available for this question yet." },
      { status: 404 },
    );
  }

  return NextResponse.json({
    ok: true,
    questionId: question.id,
    audioUrl: question.audioPath,
    transcriptVisible: false,
    answerKeyVisible: false,
  });
}
