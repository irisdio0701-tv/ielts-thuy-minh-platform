import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { generateStudyPlan } from "@/modules/study-plan/studyPlanEngine";

const allowedWeeks = new Set([2, 4, 8, 12]);

function numberInRange(value: unknown, min: number, max: number) {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

function stringList(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && item.trim().length > 0).map((item) => item.trim()) : [];
}

export async function POST(request: Request) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => ({}));
  const weaknessTags = stringList(body.weaknessTags);
  if (
    !numberInRange(body.targetBand, 4, 9) ||
    !numberInRange(body.currentBand, 0, 9) ||
    body.currentBand > body.targetBand ||
    !allowedWeeks.has(body.weeks) ||
    !numberInRange(body.studyMinutesPerDay, 10, 360) ||
    weaknessTags.length === 0
  ) {
    return NextResponse.json(
      fail(
        "INSUFFICIENT_STUDY_PLAN_DATA",
        "Study plan generation requires targetBand, currentBand, weeks, studyMinutesPerDay, and at least one weakness tag from real progress data.",
      ),
      { status: 422 },
    );
  }

  return NextResponse.json(
    ok({
      studentId: auth.userId,
      generatedAt: new Date().toISOString(),
      source: "authenticated_student_progress_input",
      ...generateStudyPlan({
        targetBand: body.targetBand,
        currentBand: body.currentBand,
        weeks: body.weeks,
        studyMinutesPerDay: body.studyMinutesPerDay,
        weaknessTags,
      }),
    }),
  );
}
