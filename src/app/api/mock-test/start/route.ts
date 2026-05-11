import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { startOrResumeMockTestSession } from "@/modules/mock-test/mockTestSessionDb";

export async function POST(request: Request) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const mockTestId = typeof body.mockTestId === "string" ? body.mockTestId.trim() : "";
  if (!mockTestId) {
    return NextResponse.json(fail("MOCK_TEST_ID_REQUIRED", "A published mockTestId is required."), { status: 400 });
  }

  const result = await startOrResumeMockTestSession({ studentId: auth.userId, mockTestId });
  if (!result.ok) {
    return NextResponse.json(fail(result.code, result.message), { status: result.code === "MOCK_TEST_NOT_AVAILABLE" ? 404 : 409 });
  }

  return NextResponse.json(ok(result.data));
}
