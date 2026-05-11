import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { buildMockTestComposerPlan } from "@/modules/mock-test/mockTestComposer";

export async function POST(request: Request) {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const title = typeof body.title === "string" ? body.title : undefined;

  const plan = buildMockTestComposerPlan();
  if (!plan.publishable) {
    return NextResponse.json(
      {
        ...fail(
          "MOCK_TEST_COMPOSITION_BLOCKED",
          "A full IELTS mock test draft cannot be created until every section has enough student-ready content.",
        ),
        details: {
          blockers: plan.blockers,
          sections: plan.sections,
          totalImported: plan.totalImported,
          totalUsable: plan.totalUsable,
        },
      },
      { status: 409 },
    );
  }

  const { createDraftMockTestFromComposerPlan } = await import("@/modules/mock-test/mockTestComposerDb");
  const result = await createDraftMockTestFromComposerPlan({
    title,
    createdBy: auth.userId,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        ...fail(result.reason, result.message),
        details: {
          blockers: result.plan.blockers,
          sections: result.plan.sections,
          totalImported: result.plan.totalImported,
          totalUsable: result.plan.totalUsable,
        },
      },
      { status: 409 },
    );
  }

  return NextResponse.json(
    ok({
      mockTestId: result.mockTestId,
      status: result.status,
      message: "Draft mock test created from student-ready content only. It remains unpublished until final admin validation passes.",
      sections: result.plan.sections,
    }),
    { status: 201 },
  );
}
