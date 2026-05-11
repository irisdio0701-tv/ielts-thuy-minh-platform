import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { updateMockTestSessionHeartbeat } from "@/modules/mock-test/mockTestSessionDb";

export async function POST(request: Request) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const sessionId = typeof body.sessionId === "string" ? body.sessionId.trim() : "";
  const currentSection = typeof body.currentSection === "string" ? body.currentSection.trim() : null;
  const timeRemaining = typeof body.timeRemaining === "number" && Number.isFinite(body.timeRemaining)
    ? Math.max(0, Math.round(body.timeRemaining))
    : null;

  if (!sessionId) {
    return NextResponse.json(fail("SESSION_REQUIRED", "sessionId is required."), { status: 400 });
  }

  const result = await updateMockTestSessionHeartbeat({
    studentId: auth.userId,
    sessionId,
    currentSection,
    timeRemaining,
  });

  if (!result.ok) {
    const status = result.code === "SESSION_NOT_FOUND" ? 404 : result.code === "SESSION_LOCKED" ? 423 : 400;
    return NextResponse.json(fail(result.code, result.message), { status });
  }

  return NextResponse.json(ok(result.data));
}
