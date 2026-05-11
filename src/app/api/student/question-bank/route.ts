import { NextResponse } from "next/server";
import { ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { listContentForWorkflow } from "@/modules/review/contentDbWorkflow";

function sanitizeStudentPayload(payload: Record<string, unknown>) {
  const {
    answer,
    answerKey,
    answer_key,
    answer_key_json,
    modelAnswer,
    model_answer,
    answerGuide,
    answer_guide,
    verification,
    verificationEvidence,
    verification_evidence_json,
    transcript,
    explanation,
    rubric,
    ...safe
  } = payload;
  void answer;
  void answerKey;
  void answer_key;
  void answer_key_json;
  void modelAnswer;
  void model_answer;
  void answerGuide;
  void answer_guide;
  void verification;
  void verificationEvidence;
  void verification_evidence_json;
  void transcript;
  void explanation;
  void rubric;
  return safe;
}

export async function GET(request: Request) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const url = new URL(request.url);
  const take = Math.max(1, Math.min(50, Number(url.searchParams.get("take") || 24)));

  const items = await listContentForWorkflow({ publicationStatus: "published", take });
  return NextResponse.json(
    ok({
      studentId: auth.userId,
      source: "database_published_content_only",
      total: items.length,
      items: items.map((item) => ({
        id: item.id,
        title: item.title,
        skill: item.skill,
        topic: item.topic,
        difficulty: item.difficulty,
        questionType: item.questionType,
        payload: sanitizeStudentPayload(item.payload),
      })),
      empty_state: items.length === 0 ? "No published questions are available yet." : null,
    }),
  );
}
