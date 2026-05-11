import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { generatePracticeQueue } from "@/modules/practice-queue/practiceQueueEngine";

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
    !numberInRange(body.availabilityMinutes, 10, 240) ||
    !numberInRange(body.recentAccuracy, 0, 1) ||
    !numberInRange(body.dueVocabCount, 0, 10000) ||
    weaknessTags.length === 0
  ) {
    return NextResponse.json(
      fail(
        "INSUFFICIENT_PRACTICE_DATA",
        "Practice queue generation requires availabilityMinutes, recentAccuracy, dueVocabCount, and at least one weakness tag from real progress data.",
      ),
      { status: 422 },
    );
  }

  return NextResponse.json(
    ok({
      studentId: auth.userId,
      generatedAt: new Date().toISOString(),
      source: "authenticated_student_progress_input",
      ...generatePracticeQueue({
        availabilityMinutes: body.availabilityMinutes,
        weaknessTags,
        recentAccuracy: body.recentAccuracy,
        dueVocabCount: body.dueVocabCount,
      }),
    }),
  );
}
