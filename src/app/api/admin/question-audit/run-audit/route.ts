import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { runPersistedQuestionAudit } from "@/modules/question-audit/auditRunner";

export async function POST(request: Request) {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const result = await runPersistedQuestionAudit({
    actorId: auth.userId,
    scope: typeof body.scope === "string" ? body.scope : "question_bank",
    limit: typeof body.limit === "number" ? body.limit : 500,
  });

  if (!result) {
    return NextResponse.json(
      fail("QUESTION_AUDIT_STORE_NOT_MIGRATED", "Question audit tables are not migrated yet. Run Prisma migrations before creating audit runs."),
      { status: 503 },
    );
  }

  return NextResponse.json(
    ok({
      source: "persisted_question_audit_runner",
      run: result.run,
      createdIssues: result.createdIssues.length,
      checkedAt: new Date().toISOString(),
    }),
    { status: 201 },
  );
}
