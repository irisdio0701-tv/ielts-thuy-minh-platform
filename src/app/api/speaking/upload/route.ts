import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const contentType = request.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    return NextResponse.json(
      fail("STORAGE_NOT_CONFIGURED", "Speaking audio upload is blocked until production object storage is configured. Text/transcript submissions can still be saved for teacher review."),
      { status: 503 },
    );
  }

  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  const questionId = typeof body.questionId === "string" && body.questionId.trim() ? body.questionId.trim() : "speaking-practice-ad-hoc";
  const transcript = typeof body.transcript === "string" ? body.transcript.trim() : typeof body.responseText === "string" ? body.responseText.trim() : "";
  const audioUrl = typeof body.audioUrl === "string" && body.audioUrl.trim() ? body.audioUrl.trim() : null;
  const duration = typeof body.duration === "number" && Number.isFinite(body.duration) ? Math.max(0, Math.round(body.duration)) : 0;
  const sessionId = typeof body.sessionId === "string" && body.sessionId.trim() ? body.sessionId.trim() : null;

  if (!transcript && !audioUrl) {
    return NextResponse.json(fail("SPEAKING_RESPONSE_REQUIRED", "Provide a transcript/text response or a stored audio URL before submitting Speaking practice."), { status: 400 });
  }

  const submission = await prisma.prodSpeakingSubmission.create({
    data: {
      sessionId,
      studentId: auth.userId,
      questionId,
      audioUrl,
      transcript: transcript || null,
      duration,
      feedbackSummary: "Teacher review pending. AI/transcription feedback is unavailable unless configured.",
      strengthsJson: "[]",
      weaknessesJson: "[]",
      improvementPlanJson: JSON.stringify(["Teacher review pending."]),
      scoredBy: "teacher_pending",
      reviewStatus: "pending",
    },
  });

  return NextResponse.json(ok({ submissionId: submission.id, feedbackStatus: "teacher_review_pending", reviewStatus: submission.reviewStatus }));
}
