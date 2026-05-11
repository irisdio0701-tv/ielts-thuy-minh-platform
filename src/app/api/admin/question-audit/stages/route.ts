import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getPersistedQuestionAuditStages } from "@/modules/question-audit/questionAuditDb";

export async function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const stages = await getPersistedQuestionAuditStages();
  return NextResponse.json({
    count: stages.length,
    stages,
    source: "production_question_audit_stage_store",
    empty_state: stages.length === 0 ? "No persisted question-audit stages are available yet." : null,
  });
}
