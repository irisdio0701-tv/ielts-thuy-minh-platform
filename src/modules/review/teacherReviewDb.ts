import { prisma } from "@/lib/prisma";
import { getServerRole, getServerUserId } from "@/lib/auth/serverRole";
import { recordAuditEvent } from "@/modules/ops/auditEvent";

const tableExistenceCache = new Map<string, boolean>();

async function tableExists(tableName: string) {
  if (tableExistenceCache.has(tableName)) return tableExistenceCache.get(tableName) as boolean;
  try {
    const rows = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
      "SELECT name FROM sqlite_master WHERE type='table' AND name=?",
      tableName,
    );
    const exists = rows.length > 0;
    tableExistenceCache.set(tableName, exists);
    return exists;
  } catch {
    tableExistenceCache.set(tableName, true);
    return true;
  }
}

async function findManySafely<T>(delegate: any, args: unknown, tableName: string): Promise<T[]> {
  try {
    if (!(await tableExists(tableName))) return [];
    return await delegate.findMany(args as never);
  } catch {
    return [];
  }
}

async function findFirstSafely<T>(delegate: any, args: unknown, tableName: string): Promise<T | null> {
  try {
    if (!(await tableExists(tableName))) return null;
    return await delegate.findFirst(args as never);
  } catch {
    return null;
  }
}

function parseList(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return value.split(",").map((item) => item.trim()).filter(Boolean);
  }
}

function parseObject(value: string | null | undefined): Record<string, unknown> {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function numeric(value: unknown): number | null {
  if (typeof value === "string" && !value.trim()) return null;
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

function hasRubricScores(value: Record<string, unknown> | undefined, keys: string[]) {
  return Boolean(value && keys.every((key) => numeric(value[key]) !== null));
}

export async function getCalibrationSummary() {
  const records = await findManySafely<{
    id: string;
    submissionId: string;
    submissionType: string;
    aiOverallBand: number;
    teacherOverallBand: number;
    overallDifference: number;
    calibrationStatus: string;
    qualityFlags: string | null;
    engineVersionId: string | null;
    createdAt: Date;
  }>(
    prisma.scoreCalibrationRecord,
    { orderBy: { createdAt: "desc" }, take: 50 },
    "ScoreCalibrationRecord",
  );

  const averageDifference = records.length
    ? records.reduce((sum, item) => sum + item.overallDifference, 0) / records.length
    : 0;
  const withinHalfBand = records.filter((item) => item.overallDifference <= 0.5).length;
  const criticalRecords = records.filter((item) => item.calibrationStatus === "critical_difference").length;
  const engineVersions = new Set(records.map((item) => item.engineVersionId).filter(Boolean)).size;

  return {
    averageDifference,
    records: records.length,
    withinHalfBand,
    criticalMismatchRate: records.length ? criticalRecords / records.length : 0,
    criticalRecords,
    engineVersions,
    items: records.map((record) => ({
      id: record.id,
      submissionId: record.submissionId,
      submissionType: record.submissionType,
      aiOverallBand: record.aiOverallBand,
      teacherOverallBand: record.teacherOverallBand,
      overallDifference: record.overallDifference,
      calibrationStatus: record.calibrationStatus,
      qualityFlags: parseList(record.qualityFlags),
      engineVersionId: record.engineVersionId ?? "unversioned",
      createdAt: record.createdAt,
    })),
  };
}

export async function getVisibleTeacherFeedback() {
  const studentId = getServerUserId();
  if (!studentId) return [];

  return findManySafely<{
    id: string;
    submissionId: string | null;
    submissionType: string;
    feedbackText: string;
    scoreOverrideJson: string;
    createdAt: Date;
  }>(
    prisma.prodTeacherFeedback,
    {
      where: { studentId, visibleToStudent: true },
      orderBy: { createdAt: "desc" },
      take: 20,
    },
    "ProdTeacherFeedback",
  );
}

export async function getWritingReviewDetail(submissionId: string) {
  const [review, submission] = await Promise.all([
    findFirstSafely<{
      id: string;
      submissionId: string;
      aiOverallBand: number | null;
      teacherOverallBand: number;
      taskResponseOrAchievementScore: number;
      coherenceCohesionScore: number;
      lexicalResourceScore: number;
      grammarScore: number;
      overallComment: string | null;
      criterionFeedbackJson: string | null;
      teacherCorrectionsJson: string | null;
      sendToStudent: boolean;
      reviewStatus: string;
      updatedAt: Date;
    }>(prisma.writingTeacherReview, { where: { submissionId } }, "WritingTeacherReview"),
    findFirstSafely<{
      id: string;
      taskId: string;
      responseText: string;
      wordCount: number;
      estimatedBand: number | null;
      feedbackSummary: string | null;
      detailedFeedbackJson: string;
      sentenceFeedbackJson: string;
      improvementPlanJson: string;
      teacherReviewStatus: string;
      submittedAt: Date;
    }>(prisma.prodWritingSubmission, { where: { id: submissionId } }, "ProdWritingSubmission"),
  ]);
  const task = submission?.taskId
    ? await findFirstSafely<{
        id: string;
        taskType: string;
        module: string;
        prompt: string;
        visualUrl: string | null;
        timeLimit: number;
        minimumWordCount: number;
        recommendedWordCount: number;
      }>(prisma.prodWritingTask, { where: { id: submission.taskId } }, "ProdWritingTask")
    : null;

  return {
    review,
    submission,
    task,
    criterionFeedback: parseObject(review?.criterionFeedbackJson),
    corrections: parseList(review?.teacherCorrectionsJson),
    aiDetailedFeedback: parseList(submission?.detailedFeedbackJson),
    sentenceFeedback: parseList(submission?.sentenceFeedbackJson),
    improvementPlan: parseList(submission?.improvementPlanJson),
  };
}

export async function getSpeakingReviewDetail(recordingId: string) {
  const [review, submission] = await Promise.all([
    findFirstSafely<{
      id: string;
      recordingId: string;
      aiOverallBand: number | null;
      teacherOverallBand: number;
      fluencyCoherenceScore: number;
      lexicalResourceScore: number;
      grammarScore: number;
      pronunciationScore: number;
      overallComment: string | null;
      criterionFeedbackJson: string | null;
      pronunciationNotesJson: string | null;
      sendToStudent: boolean;
      reviewStatus: string;
      updatedAt: Date;
    }>(prisma.speakingTeacherReview, { where: { recordingId } }, "SpeakingTeacherReview"),
    findFirstSafely<{
      id: string;
      questionId: string;
      audioUrl: string | null;
      transcript: string | null;
      duration: number;
      fluencyScore: number | null;
      lexicalScore: number | null;
      grammarScore: number | null;
      pronunciationScore: number | null;
      estimatedBand: number | null;
      feedbackSummary: string | null;
      strengthsJson: string;
      weaknessesJson: string;
      improvementPlanJson: string;
      reviewStatus: string;
      createdAt: Date;
    }>(prisma.prodSpeakingSubmission, { where: { id: recordingId } }, "ProdSpeakingSubmission"),
  ]);
  const question = submission?.questionId
    ? await findFirstSafely<{
        id: string;
        part: string;
        questionPrompt: string;
        preparationTime: number;
        speakingTime: number;
        difficulty: string;
      }>(prisma.prodSpeakingQuestion, { where: { id: submission.questionId } }, "ProdSpeakingQuestion")
    : null;

  return {
    review,
    submission,
    question,
    criterionFeedback: parseObject(review?.criterionFeedbackJson),
    pronunciationNotes: parseList(review?.pronunciationNotesJson),
    strengths: parseList(submission?.strengthsJson),
    weaknesses: parseList(submission?.weaknessesJson),
    improvementPlan: parseList(submission?.improvementPlanJson),
  };
}

export async function getTeacherReviewTasks(input: {
  skill?: string;
  status?: string;
  student?: string;
  query?: string;
  page?: number;
  pageSize?: number;
} = {}) {
  const userId = getServerUserId();
  const role = getServerRole();
  const pageSize = Math.min(Math.max(input.pageSize ?? 25, 1), 100);
  const page = Math.max(input.page ?? 1, 1);
  if (!userId) return { items: [], total: 0, page: 1, pageSize, totalPages: 1 };

  const teacherWhere = role === "teacher" ? { teacherId: userId } : {};
  const skillFilter = (input.skill || "all").toLowerCase();
  const statusFilter = (input.status || "all").toLowerCase();
  const studentFilter = (input.student || "").trim().toLowerCase();
  const query = (input.query || "").trim().toLowerCase();
  const [writingReviews, speakingReviews, pendingWriting, pendingSpeaking] = await Promise.all([
    findManySafely<{
      id: string;
      submissionId: string;
      studentId: string;
      aiOverallBand: number | null;
      teacherOverallBand: number;
      reviewStatus: string;
      sendToStudent: boolean;
      updatedAt: Date;
    }>(
      prisma.writingTeacherReview,
      {
        where: teacherWhere,
        orderBy: { updatedAt: "desc" },
        take: 100,
      },
      "WritingTeacherReview",
    ),
    findManySafely<{
      id: string;
      recordingId: string;
      studentId: string;
      aiOverallBand: number | null;
      teacherOverallBand: number;
      reviewStatus: string;
      sendToStudent: boolean;
      updatedAt: Date;
    }>(
      prisma.speakingTeacherReview,
      {
        where: teacherWhere,
        orderBy: { updatedAt: "desc" },
        take: 100,
      },
      "SpeakingTeacherReview",
    ),
    findManySafely<{
      id: string;
      studentId: string;
      taskId: string;
      wordCount: number;
      estimatedBand: number | null;
      teacherReviewStatus: string;
      updatedAt: Date;
    }>(
      prisma.prodWritingSubmission,
      {
        where: { teacherReviewStatus: { in: ["pending", "not_reviewed", "feedback_unavailable"] } },
        orderBy: { updatedAt: "desc" },
        take: 100,
      },
      "ProdWritingSubmission",
    ),
    findManySafely<{
      id: string;
      studentId: string;
      questionId: string;
      estimatedBand: number | null;
      reviewStatus: string;
      updatedAt: Date;
    }>(
      prisma.prodSpeakingSubmission,
      {
        where: { reviewStatus: { in: ["pending", "pending_ai", "feedback_unavailable"] } },
        orderBy: { updatedAt: "desc" },
        take: 100,
      },
      "ProdSpeakingSubmission",
    ),
  ]);

  const items = [
    ...pendingWriting.map((submission) => ({
      id: submission.id,
      student: submission.studentId,
      skill: "Writing",
      taskType: submission.taskId,
      reviewUrl: `/teacher/review/writing/${submission.id}`,
      aiScore: submission.estimatedBand ?? "Feedback pending",
      teacherScore: "Pending",
      priority: submission.wordCount < 150 ? "high" : "review",
      status: submission.teacherReviewStatus,
      reason: "Persisted Writing submission waiting for teacher review.",
      submittedAt: submission.updatedAt,
      updatedAt: submission.updatedAt,
    })),
    ...pendingSpeaking.map((submission) => ({
      id: submission.id,
      student: submission.studentId,
      skill: "Speaking",
      taskType: submission.questionId,
      reviewUrl: `/teacher/review/speaking/${submission.id}`,
      aiScore: submission.estimatedBand ?? "Feedback pending",
      teacherScore: "Pending",
      priority: "review",
      status: submission.reviewStatus,
      reason: "Persisted Speaking submission waiting for teacher review.",
      submittedAt: submission.updatedAt,
      updatedAt: submission.updatedAt,
    })),
    ...writingReviews.map((review) => ({
      id: review.id,
      student: review.studentId,
      skill: "Writing",
      taskType: review.submissionId,
      reviewUrl: `/teacher/review/writing/${review.submissionId}`,
      aiScore: review.aiOverallBand ?? "Not scored",
      teacherScore: review.teacherOverallBand,
      priority: review.sendToStudent ? "normal" : "review",
      status: review.reviewStatus,
      reason: review.sendToStudent ? "Feedback is visible to the student." : "Teacher feedback is not released yet.",
      submittedAt: review.updatedAt,
      updatedAt: review.updatedAt,
    })),
    ...speakingReviews.map((review) => ({
      id: review.id,
      student: review.studentId,
      skill: "Speaking",
      taskType: review.recordingId,
      reviewUrl: `/teacher/review/speaking/${review.recordingId}`,
      aiScore: review.aiOverallBand ?? "Not scored",
      teacherScore: review.teacherOverallBand,
      priority: review.sendToStudent ? "normal" : "review",
      status: review.reviewStatus,
      reason: review.sendToStudent ? "Feedback is visible to the student." : "Teacher feedback is not released yet.",
      submittedAt: review.updatedAt,
      updatedAt: review.updatedAt,
    })),
  ]
    .filter((item) => skillFilter === "all" || item.skill.toLowerCase() === skillFilter)
    .filter((item) => statusFilter === "all" || String(item.status).toLowerCase() === statusFilter)
    .filter((item) => !studentFilter || item.student.toLowerCase().includes(studentFilter))
    .filter((item) => !query || [item.id, item.student, item.skill, item.taskType, item.reason, item.status].some((value) => String(value).toLowerCase().includes(query)))
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  return { items: items.slice(start, start + pageSize), total, page: safePage, pageSize, totalPages };
}
export async function submitTeacherFeedback(input: {
  teacherId: string;
  submissionId: string;
  submissionType: "writing" | "speaking";
  feedbackText: string;
  scoreOverride?: Record<string, unknown>;
  visibleToStudent?: boolean;
}) {
  const submissionType = input.submissionType.toLowerCase();
  const feedback = await prisma.prodTeacherFeedback.create({
    data: {
      teacherId: input.teacherId,
      studentId: await resolveSubmissionStudentId(input.submissionId, submissionType),
      submissionId: input.submissionId,
      submissionType,
      feedbackText: input.feedbackText,
      scoreOverrideJson: JSON.stringify(input.scoreOverride || {}),
      visibleToStudent: input.visibleToStudent ?? true,
    },
  });
  if (hasRubricScores(input.scoreOverride, submissionType === "writing"
    ? ["overallBand", "taskResponseOrAchievement", "coherenceCohesion", "lexicalResource", "grammar"]
    : ["overallBand", "fluencyCoherence", "lexicalResource", "grammar", "pronunciation"])) {
    if (submissionType === "writing") {
      const existing = await prisma.writingTeacherReview.findFirst({ where: { submissionId: input.submissionId, teacherId: input.teacherId } });
      const data = {
        teacherId: input.teacherId,
        studentId: feedback.studentId,
        submissionId: input.submissionId,
        teacherOverallBand: numeric(input.scoreOverride?.overallBand) as number,
        taskResponseOrAchievementScore: numeric(input.scoreOverride?.taskResponseOrAchievement) as number,
        coherenceCohesionScore: numeric(input.scoreOverride?.coherenceCohesion) as number,
        lexicalResourceScore: numeric(input.scoreOverride?.lexicalResource) as number,
        grammarScore: numeric(input.scoreOverride?.grammar) as number,
        overallComment: input.feedbackText,
        criterionFeedbackJson: JSON.stringify(input.scoreOverride || {}),
        sendToStudent: input.visibleToStudent ?? true,
        reviewStatus: "teacher_reviewed",
      };
      if (existing) await prisma.writingTeacherReview.update({ where: { id: existing.id }, data });
      else await prisma.writingTeacherReview.create({ data });
    } else {
      const existing = await prisma.speakingTeacherReview.findFirst({ where: { recordingId: input.submissionId, teacherId: input.teacherId } });
      const data = {
        teacherId: input.teacherId,
        studentId: feedback.studentId,
        recordingId: input.submissionId,
        teacherOverallBand: numeric(input.scoreOverride?.overallBand) as number,
        fluencyCoherenceScore: numeric(input.scoreOverride?.fluencyCoherence) as number,
        lexicalResourceScore: numeric(input.scoreOverride?.lexicalResource) as number,
        grammarScore: numeric(input.scoreOverride?.grammar) as number,
        pronunciationScore: numeric(input.scoreOverride?.pronunciation) as number,
        overallComment: input.feedbackText,
        criterionFeedbackJson: JSON.stringify(input.scoreOverride || {}),
        sendToStudent: input.visibleToStudent ?? true,
        reviewStatus: "teacher_reviewed",
      };
      if (existing) await prisma.speakingTeacherReview.update({ where: { id: existing.id }, data });
      else await prisma.speakingTeacherReview.create({ data });
    }
  }
  if (submissionType === "writing") {
    await prisma.prodWritingSubmission.update({ where: { id: input.submissionId }, data: { teacherReviewStatus: "teacher_reviewed" } });
  } else {
    await prisma.prodSpeakingSubmission.update({ where: { id: input.submissionId }, data: { reviewStatus: "teacher_reviewed" } });
  }
  await recordAuditEvent({
    eventType: "teacher_feedback_saved",
    actorUserId: input.teacherId,
    actorRole: "teacher",
    entityType: `${submissionType}_submission`,
    entityId: input.submissionId,
    status: "completed",
    previousStatus: "pending",
    newStatus: "teacher_reviewed",
    metadata: { visibleToStudent: input.visibleToStudent ?? true, hasRubricScores: Boolean(input.scoreOverride && Object.keys(input.scoreOverride).length) },
  });
  await recordAuditEvent({
    eventType: "teacher_marked_reviewed",
    actorUserId: input.teacherId,
    actorRole: "teacher",
    entityType: `${submissionType}_submission`,
    entityId: input.submissionId,
    status: "completed",
  });
  return feedback;
}

async function resolveSubmissionStudentId(submissionId: string, submissionType: string) {
  if (submissionType === "writing") {
    const submission = await prisma.prodWritingSubmission.findUnique({ where: { id: submissionId } });
    if (!submission) throw new Error("Writing submission was not found.");
    return submission.studentId;
  }
  const submission = await prisma.prodSpeakingSubmission.findUnique({ where: { id: submissionId } });
  if (!submission) throw new Error("Speaking submission was not found.");
  return submission.studentId;
}



