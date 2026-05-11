import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { saveReadingDraftAnswers } from "@/modules/reading/readingAttemptPersistence";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: { attemptId: string } }) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const body = await request.json().catch(() => ({})) as { answers?: Record<string, string>; timeSpentSeconds?: number };
  const result = await saveReadingDraftAnswers({
    userId: auth.userId,
    attemptId: params.attemptId,
    answers: body.answers || {},
    timeSpentSeconds: body.timeSpentSeconds,
  });
  if (!result.ok) return NextResponse.json({ ok: false, error: { code: result.code, message: result.message } }, { status: result.code === "ATTEMPT_NOT_FOUND" ? 404 : 400 });
  return NextResponse.json({ ok: true, data: result.data });
}
