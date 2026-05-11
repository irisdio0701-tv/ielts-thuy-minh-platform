import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { saveMockTestAnswer } from "@/modules/mock-test/mockTestSessionDb";

export async function POST(request: Request) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const sessionId = typeof body.sessionId === "string" ? body.sessionId.trim() : "";
  const questionId = typeof body.questionId === "string" ? body.questionId.trim() : "";
  const answerText = typeof body.answerText === "string" ? body.answerText : "";
  const timeSpentSeconds = typeof body.timeSpentSeconds === "number" && Number.isFinite(body.timeSpentSeconds)
    ? Math.max(0, Math.round(body.timeSpentSeconds))
    : null;
  const timeRemaining = typeof body.timeRemaining === "number" && Number.isFinite(body.timeRemaining)
    ? Math.max(0, Math.round(body.timeRemaining))
    : null;
  const flagged = Boolean(body.flagged);

  if (!sessionId || !questionId) {
    return NextResponse.json(
      fail("SESSION_AND_QUESTION_REQUIRED", "sessionId and questionId are required to autosave a mock-test answer."),
      { status: 400 },
    );
  }

  const result = await saveMockTestAnswer({
    studentId: auth.userId,
    sessionId,
    questionId,
    answerText,
    timeSpentSeconds,
    timeRemaining,
    flagged,
  });

  if (!result.ok) {
    const status = result.code === "SESSION_NOT_FOUND" ? 404 : result.code === "SESSION_LOCKED" ? 423 : 400;
    return NextResponse.json(fail(result.code, result.message), { status });
  }

  return NextResponse.json(ok(result.data));
}
