import { NextResponse } from "next/server";
import { createHash } from "crypto";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { prisma } from "@/lib/prisma";
import { analyseWritingSubmission, type WritingTaskType } from "@/modules/writing/writingScoringEngine";

const taskTypeMap: Record<string, WritingTaskType> = {
  academic_task_1: "academic_task_1",
  academic_task1: "academic_task_1",
  academic_task1_graph: "academic_task_1",
  academic_task1_chart: "academic_task_1",
  academic_task1_table: "academic_task_1",
  academic_task1_process: "academic_task_1",
  academic_task1_map: "academic_task_1",
  general_task_1: "general_task_1",
  general_task1: "general_task_1",
  general_task1_letter: "general_task_1",
  task_2: "task_2",
  task2: "task_2",
  task2_essay: "task_2",
};

function countWords(value: string) {
  return value.trim().split(/\s+/).filter(Boolean).length;
}

export async function POST(request: Request) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const contentType = request.headers.get("content-type") || "";
  const body = contentType.includes("application/json")
    ? await request.json().catch(() => ({}))
    : Object.fromEntries((await request.formData().catch(() => new FormData())).entries());
  const taskTypeRaw = String(body.taskType || body.task_type || "").trim();
  const taskType = taskTypeMap[taskTypeRaw];
  const taskId = String(body.taskId || body.task_id || "").trim();
  const prompt = String(body.prompt || "").trim();
  const answer = String(body.answer || body.responseText || "").trim();

  if (!taskType) {
    return NextResponse.json(
      fail("WRITING_TASK_TYPE_INVALID", "taskType must be academic_task_1, general_task_1, or task_2."),
      { status: 400 },
    );
  }

  if (!prompt) {
    return NextResponse.json(fail("WRITING_PROMPT_REQUIRED", "A Writing prompt is required before scoring."), {
      status: 400,
    });
  }

  if (!answer) {
    return NextResponse.json(fail("WRITING_ANSWER_REQUIRED", "A Writing response is required before scoring."), {
      status: 400,
    });
  }

  const wordCount = countWords(answer);
  if (wordCount < 20) {
    return NextResponse.json(
      fail("WRITING_RESPONSE_TOO_SHORT", "The response is too short for a meaningful IELTS-style estimate."),
      { status: 422 },
    );
  }

  const minimumWordCount = taskType === "task_2" ? 250 : 150;
  const warnings = wordCount < minimumWordCount
    ? [`This response is under the IELTS minimum guideline of ${minimumWordCount} words.`]
    : [];

  const result = analyseWritingSubmission(taskType, prompt, answer);
  const stableTaskId = taskId || `ad-hoc-${taskType}-${createHash("sha1").update(prompt).digest("hex").slice(0, 12)}`;
  const submission = await prisma.prodWritingSubmission.create({
    data: {
      studentId: auth.userId,
      taskId: stableTaskId,
      responseText: answer,
      wordCount,
      timeSpent: typeof body.timeSpentSeconds === "number" && Number.isFinite(body.timeSpentSeconds) ? Math.max(0, Math.round(body.timeSpentSeconds)) : undefined,
      taskScore: result.criterionScores.taskResponseOrAchievement,
      coherenceCohesionScore: result.criterionScores.coherenceAndCohesion,
      lexicalResourceScore: result.criterionScores.lexicalResource,
      grammarScore: result.criterionScores.grammaticalRangeAndAccuracy,
      estimatedBand: result.estimatedBand,
      feedbackSummary: result.contentRelevanceFeedback,
      detailedFeedbackJson: JSON.stringify(Object.entries(result.criterionFeedback).map(([criterion, feedback]) => `${criterion}: ${feedback}`)),
      improvementPlanJson: JSON.stringify(result.warnings.length ? result.warnings : ["Teacher review pending."]),
      scoredBy: "deterministic_practice_estimate",
      teacherReviewStatus: "pending",
    },
  });
  return NextResponse.json(
    ok({
      ...result,
      submissionId: submission.id,
      studentId: auth.userId,
      minimumWordCount,
      validationWarnings: warnings,
      scoringMode: "deterministic_practice_estimate",
      feedbackStatus: "teacher_review_pending",
    }),
  );
}
