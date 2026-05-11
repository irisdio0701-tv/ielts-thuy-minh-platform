import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { submitReadingAttempt } from "@/modules/reading/readingAttemptPersistence";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const body = await request.json().catch(() => ({})) as { testId?: string; attemptId?: string; answers?: Record<string, string>; timeSpentSeconds?: number };
  if (!body.testId || !body.attemptId) return NextResponse.json({ ok: false, error: "Missing Reading test or attempt id." }, { status: 400 });
  if (body.attemptId.startsWith("local-")) {
    return NextResponse.json({ ok: false, error: "Start a persisted Reading attempt before submitting." }, { status: 409 });
  }
  const result = await submitReadingAttempt({ userId: auth.userId, attemptId: body.attemptId, answers: body.answers || {}, timeSpentSeconds: body.timeSpentSeconds });
  if (!result.ok) return NextResponse.json({ ok: false, error: result.message }, { status: result.code === "ATTEMPT_NOT_FOUND" ? 404 : 400 });
  return NextResponse.json({ ok: true, data: result.data });
}
