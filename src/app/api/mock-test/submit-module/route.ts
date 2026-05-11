import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { submitMockTestModule } from "@/modules/mock-test/mockTestSessionDb";

export async function POST(request: Request) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const sessionId = typeof body.sessionId === "string" ? body.sessionId.trim() : "";
  const skill = typeof body.skill === "string" ? body.skill.trim().toLowerCase() : "";
  const timeSpentSeconds = typeof body.timeSpentSeconds === "number" && Number.isFinite(body.timeSpentSeconds)
    ? Math.max(0, Math.round(body.timeSpentSeconds))
    : null;

  if (!sessionId || !skill) {
    return NextResponse.json(fail("SESSION_AND_SKILL_REQUIRED", "sessionId and skill are required to submit a mock-test module."), { status: 400 });
  }

  const result = await submitMockTestModule({ studentId: auth.userId, sessionId, skill, timeSpentSeconds });
  if (!result.ok) {
    const status = result.code === "SESSION_NOT_FOUND" ? 404 : result.code === "MODULE_ORDER_BLOCKED" ? 409 : 400;
    return NextResponse.json(fail(result.code, result.message), { status });
  }

  return NextResponse.json(ok(result.data));
}
