import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { submitMockTestSession } from "@/modules/mock-test/mockTestSessionDb";

export async function POST(request: Request) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const sessionId = typeof body.sessionId === "string" ? body.sessionId.trim() : "";
  if (!sessionId) {
    return NextResponse.json(fail("SESSION_ID_REQUIRED", "A mock-test sessionId is required."), { status: 400 });
  }

  const result = await submitMockTestSession({ studentId: auth.userId, sessionId });
  if (!result.ok) {
    const status = result.code === "SESSION_NOT_FOUND" ? 404 : result.code === "SESSION_ALREADY_SUBMITTED" ? 409 : 400;
    return NextResponse.json(fail(result.code, result.message), { status });
  }

  return NextResponse.json(ok(result.data));
}
