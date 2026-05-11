import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { publishMockTestAfterValidation } from "@/modules/mock-test/mockTestComposerDb";

export async function POST(request: Request) {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const mockTestId = typeof body.mockTestId === "string" ? body.mockTestId.trim() : "";

  if (!mockTestId) {
    return NextResponse.json(fail("MOCK_TEST_ID_REQUIRED", "mockTestId is required."), { status: 400 });
  }

  const result = await publishMockTestAfterValidation(mockTestId, auth.userId);
  if (!result.ok) {
    return NextResponse.json(
      {
        ...fail(result.reason, "Mock test cannot be published until all validation blockers are resolved."),
        details: { blockers: result.blockers },
      },
      { status: 409 },
    );
  }

  return NextResponse.json(
    ok({
      mockTestId: result.mockTestId,
      status: result.status,
      publishedAt: result.publishedAt,
      message: "Mock test published after strict student-ready validation.",
    }),
  );
}
