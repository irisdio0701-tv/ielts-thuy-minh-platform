import { NextRequest, NextResponse } from "next/server";
import { assertAIRequestAllowed } from "@/lib/ai/rateLimit";
import { OpenAITutorProvider } from "@/lib/ai/tutor/openaiTutorProvider";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { aiErrorResponse, jsonBody, requestIp } from "../../_utils";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  try {
    const body = await jsonBody<{ studentMessage?: string; questionId?: string; skillType?: string; targetExam?: "IELTS" | "PTE"; targetScore?: string; language?: "vi" | "en" }>(request);
    const studentMessage = String(body.studentMessage || "").trim();
    if (!studentMessage) return NextResponse.json({ ok: false, error: { code: "missing_message", message: "studentMessage is required." } }, { status: 400 });
    assertAIRequestAllowed({ userId: auth.userId, ip: requestIp(request), inputChars: studentMessage.length });
    const tutor = new OpenAITutorProvider();
    const result = await tutor.chatWithStudent({
      userId: auth.userId,
      studentMessage,
      questionId: body.questionId,
      skillType: body.skillType,
      targetExam: body.targetExam,
      targetScore: body.targetScore,
      language: body.language,
    });
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    return aiErrorResponse(error);
  }
}
