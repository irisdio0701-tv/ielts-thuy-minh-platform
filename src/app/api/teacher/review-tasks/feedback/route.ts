import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { submitTeacherFeedback } from "@/modules/review/teacherReviewDb";

export async function POST(request: Request) {
  const auth = requireAnyRole(["teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  const submissionId = typeof body.submissionId === "string" ? body.submissionId.trim() : "";
  const submissionType = typeof body.submissionType === "string" ? body.submissionType.trim().toLowerCase() : "";
  const feedbackText = typeof body.feedbackText === "string" ? body.feedbackText.trim() : "";
  if (!submissionId || !["writing", "speaking"].includes(submissionType) || !feedbackText) {
    return NextResponse.json(fail("TEACHER_FEEDBACK_INVALID", "submissionId, submissionType, and feedbackText are required."), { status: 400 });
  }
  try {
    const feedback = await submitTeacherFeedback({
      teacherId: auth.userId,
      submissionId,
      submissionType: submissionType as "writing" | "speaking",
      feedbackText,
      scoreOverride: typeof body.scoreOverride === "object" && body.scoreOverride ? body.scoreOverride as Record<string, unknown> : {},
      visibleToStudent: body.visibleToStudent !== false,
    });
    return NextResponse.json(ok({ feedbackId: feedback.id, visibleToStudent: feedback.visibleToStudent }));
  } catch (error) {
    return NextResponse.json(fail("TEACHER_FEEDBACK_FAILED", error instanceof Error ? error.message : "Teacher feedback could not be saved."), { status: 404 });
  }
}
