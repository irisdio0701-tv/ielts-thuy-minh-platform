import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { answerKeyConfidenceSchema } from "@/modules/stages201to220/questionAuditData";
import { getPersistedAnswerKeyConfidenceRecords } from "@/modules/question-audit/questionAuditDb";

export async function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const records = await getPersistedAnswerKeyConfidenceRecords();
  return NextResponse.json({
    schema: answerKeyConfidenceSchema,
    records,
    source: "production_answer_key_confidence_store",
    empty_state: records.length === 0 ? "No persisted answer-key confidence records are available yet." : null,
  });
}
