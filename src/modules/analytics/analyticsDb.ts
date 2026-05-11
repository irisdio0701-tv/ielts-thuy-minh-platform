import { prisma } from "@/lib/prisma";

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

async function countSafely(delegate: any, args: unknown, tableName: string): Promise<number> {
  try {
    if (!(await tableExists(tableName))) return 0;
    return await delegate.count(args as never);
  } catch {
    return 0;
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

function parseArray(value: string | null | undefined): unknown[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function toIso(value: Date | string | null | undefined) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : value;
}

function average(values: Array<number | null | undefined>) {
  const usable = values.filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  if (!usable.length) return null;
  return Math.round((usable.reduce((sum, value) => sum + value, 0) / usable.length) * 100) / 100;
}

export async function getPersistedAnalyticsSnapshots() {
  const [snapshots, adminSnapshots, teacherSnapshots] = await Promise.all([
    findManySafely<{
      id: string;
      snapshotType: string;
      scope: string;
      scopeId: string | null;
      metricsJson: string;
      createdAt: Date;
    }>(prisma.analyticsSnapshot, { orderBy: { createdAt: "desc" }, take: 50 }, "AnalyticsSnapshot"),
    findManySafely<{
      id: string;
      date: Date;
      dailyActiveStudents: number;
      weeklyActiveStudents: number;
      monthlyActiveStudents: number;
      practiceSessions: number;
      writingSubmissions: number;
      speakingRecordings: number;
      contentPendingReview: number;
      metricsJson: string | null;
      createdAt: Date;
    }>(prisma.adminAnalyticsSnapshot, { orderBy: { createdAt: "desc" }, take: 25 }, "AdminAnalyticsSnapshot"),
    findManySafely<{
      id: string;
      teacherId: string;
      date: Date;
      pendingReviews: number;
      completedReviews: number;
      averageReviewTime: number | null;
      averageAiTeacherDifference: number | null;
      studentCount: number;
      metricsJson: string | null;
      createdAt: Date;
    }>(prisma.teacherAnalyticsSnapshot, { orderBy: { createdAt: "desc" }, take: 25 }, "TeacherAnalyticsSnapshot"),
  ]);

  return {
    snapshots: snapshots.map((snapshot) => ({
      ...snapshot,
      metrics: parseObject(snapshot.metricsJson),
      createdAt: toIso(snapshot.createdAt),
    })),
    adminSnapshots: adminSnapshots.map((snapshot) => ({
      ...snapshot,
      date: toIso(snapshot.date),
      createdAt: toIso(snapshot.createdAt),
      metrics: parseObject(snapshot.metricsJson),
    })),
    teacherSnapshots: teacherSnapshots.map((snapshot) => ({
      ...snapshot,
      date: toIso(snapshot.date),
      createdAt: toIso(snapshot.createdAt),
      metrics: parseObject(snapshot.metricsJson),
    })),
  };
}

export async function createPersistedAnalyticsSnapshot(input: {
  snapshotType?: string;
  scope?: string;
  scopeId?: string | null;
  dateRangeStart?: string | null;
  dateRangeEnd?: string | null;
  createdBy?: string | null;
}) {
  if (!(await tableExists("AnalyticsSnapshot"))) return null;

  const [
    totalUsers,
    students,
    teachers,
    questions,
    publishedQuestions,
    pendingReview,
    writingSubmissions,
    speakingSubmissions,
    testSessions,
  ] = await Promise.all([
    countSafely(prisma.user, undefined, "User"),
    countSafely(prisma.user, { where: { role: "student" } }, "User"),
    countSafely(prisma.user, { where: { role: "teacher" } }, "User"),
    countSafely(prisma.prodQuestionBankItem, undefined, "ProdQuestionBankItem"),
    countSafely(prisma.prodQuestionBankItem, { where: { publishStatus: "published" } }, "ProdQuestionBankItem"),
    countSafely(prisma.prodQuestionBankItem, { where: { reviewStatus: { in: ["pending_review", "needs_review"] } } }, "ProdQuestionBankItem"),
    countSafely(prisma.prodWritingSubmission, undefined, "ProdWritingSubmission"),
    countSafely(prisma.prodSpeakingSubmission, undefined, "ProdSpeakingSubmission"),
    countSafely(prisma.prodTestSession, undefined, "ProdTestSession"),
  ]);

  const metrics = {
    totalUsers,
    students,
    teachers,
    questions,
    publishedQuestions,
    pendingReview,
    writingSubmissions,
    speakingSubmissions,
    testSessions,
    createdBy: input.createdBy ?? null,
  };

  const snapshot = await prisma.analyticsSnapshot.create({
    data: {
      snapshotType: input.snapshotType || "platform_health",
      scope: input.scope || "platform",
      scopeId: input.scopeId || null,
      dateRangeStart: input.dateRangeStart ? new Date(input.dateRangeStart) : null,
      dateRangeEnd: input.dateRangeEnd ? new Date(input.dateRangeEnd) : null,
      metricsJson: JSON.stringify(metrics),
    },
  });

  let adminSnapshot = null;
  if (await tableExists("AdminAnalyticsSnapshot")) {
    adminSnapshot = await prisma.adminAnalyticsSnapshot.create({
      data: {
        date: new Date(),
        dailyActiveStudents: students,
        weeklyActiveStudents: students,
        monthlyActiveStudents: students,
        practiceSessions: testSessions,
        writingSubmissions,
        speakingRecordings: speakingSubmissions,
        contentPendingReview: pendingReview,
        metricsJson: JSON.stringify(metrics),
      },
    });
  }

  return { snapshot, adminSnapshot, metrics };
}

export async function getPersistedAnalyticsReportExports() {
  return getPersistedAnalyticsReportExportsForScope();
}

export async function getPersistedAnalyticsReportExportsForScope(input?: {
  scope?: string;
  scopeId?: string | null;
  createdBy?: string | null;
}) {
  const where: Record<string, unknown> = {};
  if (input?.scope) where.scope = input.scope;
  if (input?.scopeId !== undefined) where.scopeId = input.scopeId;
  if (input?.createdBy !== undefined) where.createdBy = input.createdBy;

  const rows = await findManySafely<{
    id: string;
    reportType: string;
    scope: string;
    scopeId: string | null;
    format: string;
    filePath: string;
    filtersJson: string | null;
    createdBy: string | null;
    createdAt: Date;
  }>(
    prisma.analyticsReportExport,
    { where, orderBy: { createdAt: "desc" }, take: 100 },
    "AnalyticsReportExport",
  );

  return rows.map((row) => ({
    ...row,
    filters: parseObject(row.filtersJson),
    createdAt: toIso(row.createdAt),
  }));
}

export async function createPersistedAnalyticsReportExport(input: {
  reportType: string;
  scope: string;
  scopeId?: string | null;
  format?: string;
  filters?: Record<string, unknown>;
  createdBy?: string | null;
}) {
  if (!(await tableExists("AnalyticsReportExport"))) return null;
  const format = (input.format || "json").toLowerCase().replace(/[^a-z0-9_-]/g, "") || "json";
  const createdAt = new Date();
  const pendingPath = [
    "pending://secure-export-worker",
    input.scope,
    input.scopeId || "all",
    `${createdAt.toISOString().replace(/[:.]/g, "-")}.${format}`,
  ].join("/");
  const filters = {
    ...(input.filters || {}),
    exportStatus: "queued_pending_secure_worker",
    fileAvailable: false,
    note: "The export request is persisted. A private export worker/storage target must generate the downloadable file.",
  };

  const row = await prisma.analyticsReportExport.create({
    data: {
      reportType: input.reportType,
      scope: input.scope,
      scopeId: input.scopeId || null,
      format,
      filePath: pendingPath,
      filtersJson: JSON.stringify(filters),
      createdBy: input.createdBy || null,
    },
  });

  return {
    ...row,
    filters,
    createdAt: toIso(row.createdAt),
  };
}

export async function getPersistedCalibrationSummary() {
  const records = await findManySafely<{
    submissionId: string;
    submissionType: string;
    aiOverallBand: number;
    teacherOverallBand: number;
    overallDifference: number;
    meanCriterionDifference: number;
    calibrationStatus: string;
    usedForCalibration: boolean;
    createdAt: Date;
  }>(prisma.scoreCalibrationRecord, { orderBy: { createdAt: "desc" }, take: 500 }, "ScoreCalibrationRecord");

  const writing = records.filter((record) => record.submissionType.includes("writing"));
  const speaking = records.filter((record) => record.submissionType.includes("speaking"));
  return {
    averageAiTeacherDifference: average(records.map((record) => record.overallDifference)),
    writingDifference: average(writing.map((record) => record.overallDifference)),
    speakingDifference: average(speaking.map((record) => record.overallDifference)),
    totalRecords: records.length,
    usedForCalibration: records.filter((record) => record.usedForCalibration).length,
    records: records.slice(0, 50).map((record) => ({ ...record, createdAt: toIso(record.createdAt) })),
    source: "score_calibration_records",
  };
}

export async function getPersistedScoringAnalytics() {
  const [writing, speaking, scoringAudits] = await Promise.all([
    findManySafely<{
      id: string;
      studentId: string;
      estimatedBand: number | null;
      teacherReviewStatus: string;
      scoredBy: string;
      submittedAt: Date;
    }>(prisma.prodWritingSubmission, { orderBy: { submittedAt: "desc" }, take: 500 }, "ProdWritingSubmission"),
    findManySafely<{
      id: string;
      studentId: string;
      estimatedBand: number | null;
      reviewStatus: string;
      scoredBy: string;
      createdAt: Date;
    }>(prisma.prodSpeakingSubmission, { orderBy: { createdAt: "desc" }, take: 500 }, "ProdSpeakingSubmission"),
    findManySafely<{
      submissionId: string;
      skill: string;
      estimatedBand: number | null;
      confidenceLevel: string;
      auditStatus: string;
      teacherReviewRequired: boolean;
      createdAt: Date;
    }>(prisma.scoringResultAuditRecord, { orderBy: { createdAt: "desc" }, take: 500 }, "ScoringResultAuditRecord"),
  ]);

  return {
    teacherAnalytics: {
      pendingWritingReviews: writing.filter((item) => item.teacherReviewStatus !== "reviewed").length,
      pendingSpeakingReviews: speaking.filter((item) => !item.reviewStatus.includes("reviewed")).length,
      teacherReviewRequired: scoringAudits.filter((item) => item.teacherReviewRequired).length,
    },
    writingAnalytics: {
      submissions: writing.length,
      averageEstimatedBand: average(writing.map((item) => item.estimatedBand)),
      aiEstimated: writing.filter((item) => item.scoredBy === "ai").length,
    },
    speakingAnalytics: {
      submissions: speaking.length,
      averageEstimatedBand: average(speaking.map((item) => item.estimatedBand)),
      aiEstimated: speaking.filter((item) => item.scoredBy === "ai").length,
    },
    scoringAudit: {
      total: scoringAudits.length,
      highConfidence: scoringAudits.filter((item) => item.confidenceLevel === "high").length,
      needsReview: scoringAudits.filter((item) => item.auditStatus.includes("review")).length,
    },
    source: "persisted_scoring_submissions_and_audits",
  };
}

export async function getStudentVisibleReviewItems(studentId: string) {
  const [feedback, writingReviews, speakingReviews] = await Promise.all([
    findManySafely<{
      id: string;
      teacherId: string;
      submissionId: string | null;
      submissionType: string;
      feedbackText: string;
      scoreOverrideJson: string;
      createdAt: Date;
    }>(
      prisma.prodTeacherFeedback,
      { where: { studentId, visibleToStudent: true }, orderBy: { createdAt: "desc" }, take: 50 },
      "ProdTeacherFeedback",
    ),
    findManySafely<{
      id: string;
      submissionId: string;
      teacherId: string;
      teacherOverallBand: number;
      overallComment: string | null;
      criterionFeedbackJson: string | null;
      createdAt: Date;
    }>(
      prisma.writingTeacherReview,
      { where: { studentId, sendToStudent: true }, orderBy: { createdAt: "desc" }, take: 50 },
      "WritingTeacherReview",
    ),
    findManySafely<{
      id: string;
      recordingId: string;
      teacherId: string;
      teacherOverallBand: number;
      overallComment: string | null;
      criterionFeedbackJson: string | null;
      pronunciationNotesJson: string | null;
      createdAt: Date;
    }>(
      prisma.speakingTeacherReview,
      { where: { studentId, sendToStudent: true }, orderBy: { createdAt: "desc" }, take: 50 },
      "SpeakingTeacherReview",
    ),
  ]);

  return [
    ...feedback.map((item) => ({
      id: item.id,
      type: item.submissionType,
      submissionId: item.submissionId,
      teacherId: item.teacherId,
      feedback: item.feedbackText,
      scoreOverride: parseObject(item.scoreOverrideJson),
      createdAt: toIso(item.createdAt),
      source: "teacher_feedback",
    })),
    ...writingReviews.map((item) => ({
      id: item.id,
      type: "writing",
      submissionId: item.submissionId,
      teacherId: item.teacherId,
      teacherOverallBand: item.teacherOverallBand,
      feedback: item.overallComment || "Teacher review has been released.",
      criterionFeedback: parseArray(item.criterionFeedbackJson),
      createdAt: toIso(item.createdAt),
      source: "writing_teacher_review",
    })),
    ...speakingReviews.map((item) => ({
      id: item.id,
      type: "speaking",
      submissionId: item.recordingId,
      teacherId: item.teacherId,
      teacherOverallBand: item.teacherOverallBand,
      feedback: item.overallComment || "Teacher review has been released.",
      criterionFeedback: parseArray(item.criterionFeedbackJson),
      pronunciationNotes: parseArray(item.pronunciationNotesJson),
      createdAt: toIso(item.createdAt),
      source: "speaking_teacher_review",
    })),
  ].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}
