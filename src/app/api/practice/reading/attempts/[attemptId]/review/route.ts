import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getReadingAttemptReviewDTO } from "@/modules/reading/readingAttemptPersistence";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: { attemptId: string } }) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const result = await getReadingAttemptReviewDTO({ userId: auth.userId, attemptId: params.attemptId });
  if (!result.ok) return NextResponse.json({ ok: false, error: { code: result.code, message: result.message } }, { status: result.code === "REVIEW_LOCKED" ? 423 : result.code === "ATTEMPT_NOT_FOUND" ? 404 : 400 });
  return NextResponse.json({ ok: true, data: result.data });
}
