import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { startOrResumeReadingAttempt } from "@/modules/reading/readingAttemptPersistence";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const body = await request.json().catch(() => ({})) as { testId?: string };
  if (!body.testId) return NextResponse.json({ ok: false, error: { code: "MISSING_TEST_ID", message: "Missing Reading test id." } }, { status: 400 });
  const result = await startOrResumeReadingAttempt({ userId: auth.userId, testId: body.testId });
  if (!result.ok) return NextResponse.json({ ok: false, error: { code: result.code, message: result.message } }, { status: result.code === "READING_TEST_NOT_FOUND" ? 404 : 400 });
  return NextResponse.json({ ok: true, data: result.data });
}
