import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { questionAuditIssueSchema, wordLevelAuditResultSchema } from "@/modules/stages201to220/questionAuditData";
import { getPersistedQuestionAuditIssues, getPersistedWordLevelAuditResults } from "@/modules/question-audit/questionAuditDb";

export async function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const [issues, wordLevelResults] = await Promise.all([getPersistedQuestionAuditIssues(), getPersistedWordLevelAuditResults()]);
  return NextResponse.json({
    schemas: { questionAuditIssueSchema, wordLevelAuditResultSchema },
    issues,
    wordLevelResults,
    source: "production_audit_store",
    empty_state: issues.length === 0 && wordLevelResults.length === 0 ? "No persisted question-audit issues are available yet." : null,
  });
}
