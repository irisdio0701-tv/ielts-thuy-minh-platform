import { prisma } from "@/lib/prisma";
import { recordAuditEvent } from "@/modules/ops/auditEvent";
import {
  getSafeReadingAttempt,
  scoreReadingAttempt,
  type ReadingScoreResult,
  type SafeReadingAttempt,
} from "./readingAttemptPack";

type ServiceResult<T> = { ok: true; data: T } | { ok: false; code: string; message: string; details?: unknown };

type ReadingAttemptStatus = "not_started" | "in_progress" | "submitted" | "review_available" | "expired" | "abandoned";

type ReadingAttemptMeta = {
  testId: string;
  testCode: string;
  status: ReadingAttemptStatus;
  sourcePack: string;
  timeLimitSeconds: number;
  timeSpentSeconds: number;
  lastSavedAt?: string;
  submittedAt?: string;
  reviewAvailable?: boolean;
};

export type ReadingPreSubmitDTO = {
  attempt: SafeReadingAttempt;
  persistedAttempt: {
    id: string;
    status: ReadingAttemptStatus;
    startedAt: string;
    lastSavedAt: string | null;
    timeLimitSeconds: number;
    timeSpentSeconds: number;
    draftAnswers: Record<string, string>;
  };
};

export type ReadingReviewDTO = {
  attemptId: string;
  testId: string;
  testCode: string;
  status: ReadingAttemptStatus;
  startedAt: string;
  submittedAt: string;
  timeSpentSeconds: number;
  rawScore: number;
  maxScore: number;
  estimatedBand: number;
  review: ReadingScoreResult;
};

function safeJson(value: unknown) {
  return JSON.stringify(value ?? {});
}

function parseJsonObject(value: string | null | undefined): Record<string, unknown> {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

function parseMeta(value: string | null | undefined): ReadingAttemptMeta | null {
  const parsed = parseJsonObject(value);
  if (typeof parsed.testCode !== "string") return null;
  return {
    testId: typeof parsed.testId === "string" ? parsed.testId : parsed.testCode,
    testCode: parsed.testCode,
    status: isReadingStatus(parsed.status) ? parsed.status : "in_progress",
    sourcePack: typeof parsed.sourcePack === "string" ? parsed.sourcePack : "ielts_academic_reading_writing_speaking_pack_v1",
    timeLimitSeconds: typeof parsed.timeLimitSeconds === "number" ? parsed.timeLimitSeconds : 3600,
    timeSpentSeconds: typeof parsed.timeSpentSeconds === "number" ? parsed.timeSpentSeconds : 0,
    lastSavedAt: typeof parsed.lastSavedAt === "string" ? parsed.lastSavedAt : undefined,
    submittedAt: typeof parsed.submittedAt === "string" ? parsed.submittedAt : undefined,
    reviewAvailable: Boolean(parsed.reviewAvailable),
  };
}

function isReadingStatus(value: unknown): value is ReadingAttemptStatus {
  return typeof value === "string" && ["not_started", "in_progress", "submitted", "review_available", "expired", "abandoned"].includes(value);
}

function buildMeta(attempt: SafeReadingAttempt, overrides: Partial<ReadingAttemptMeta> = {}): ReadingAttemptMeta {
  const timeLimitSeconds = attempt.timing.recommendedMinutes * 60;
  return {
    testId: attempt.test.id,
    testCode: attempt.test.code,
    status: "in_progress",
    sourcePack: "ielts_academic_reading_writing_speaking_pack_v1",
    timeLimitSeconds,
    timeSpentSeconds: 0,
    ...overrides,
  };
}

function toAnswerQuestionId(attempt: SafeReadingAttempt, questionNumber: string) {
  const question = attempt.questions.find((item) => String(item.number) === String(questionNumber));
  return question?.id || `${attempt.test.code}:${questionNumber}`;
}

function numberFromQuestionId(questionId: string) {
  const match = questionId.match(/(?:^|_)(\d{1,2})$/) || questionId.match(/:(\d{1,2})$/);
  return match ? match[1] : questionId;
}

function draftAnswersFromRows(rows: Array<{ questionId: string; studentAnswer: string | null }>) {
  const answers: Record<string, string> = {};
  for (const row of rows) answers[numberFromQuestionId(row.questionId)] = row.studentAnswer || "";
  return answers;
}

async function getOwnedAttempt(userId: string, attemptId: string) {
  return prisma.studentAttempt.findFirst({
    where: { id: attemptId, studentId: userId, skill: "reading", mode: "reading_test" },
    include: { answers: true },
  });
}

export async function startOrResumeReadingAttempt(input: { userId: string; testId: string }): Promise<ServiceResult<{ attemptId: string; resumed: boolean; testCode: string; status: ReadingAttemptStatus }>> {
  const safeAttempt = getSafeReadingAttempt(input.testId);
  if (!safeAttempt) {
    return { ok: false, code: "READING_TEST_NOT_FOUND", message: "Reading test is unavailable." };
  }

  const recentAttempts = await prisma.studentAttempt.findMany({
    where: { studentId: input.userId, skill: "reading", mode: "reading_test", submittedAt: null },
    orderBy: { startedAt: "desc" },
    take: 50,
  });
  const existing = recentAttempts.find((attempt) => parseMeta(attempt.analyticsJson)?.testCode === safeAttempt.test.code);
  if (existing) {
    return { ok: true, data: { attemptId: existing.id, resumed: true, testCode: safeAttempt.test.code, status: "in_progress" } };
  }

  const created = await prisma.studentAttempt.create({
    data: {
      studentId: input.userId,
      skill: "reading",
      mode: "reading_test",
      analyticsJson: safeJson(buildMeta(safeAttempt, { status: "in_progress" })),
    },
  });

  await recordAuditEvent({ eventType: "attempt_started", actorUserId: input.userId, actorRole: "student", entityType: "student_attempt", entityId: created.id, status: "started", metadata: { skill: "reading", resumed: false, testCode: safeAttempt.test.code } });
  return { ok: true, data: { attemptId: created.id, resumed: false, testCode: safeAttempt.test.code, status: "in_progress" } };
}

export async function getReadingAttemptPreSubmitDTO(input: { userId: string; attemptId: string }): Promise<ServiceResult<ReadingPreSubmitDTO>> {
  const attempt = await getOwnedAttempt(input.userId, input.attemptId);
  if (!attempt) return { ok: false, code: "ATTEMPT_NOT_FOUND", message: "Reading attempt was not found." };
  const meta = parseMeta(attempt.analyticsJson);
  if (!meta) return { ok: false, code: "ATTEMPT_METADATA_INVALID", message: "Reading attempt metadata is invalid." };
  if (attempt.submittedAt) {
    return { ok: false, code: "ATTEMPT_ALREADY_SUBMITTED", message: "This Reading attempt has already been submitted." };
  }
  const safeAttempt = getSafeReadingAttempt(meta.testCode);
  if (!safeAttempt) return { ok: false, code: "READING_TEST_NOT_FOUND", message: "Reading test is unavailable." };

  return {
    ok: true,
    data: {
      attempt: safeAttempt,
      persistedAttempt: {
        id: attempt.id,
        status: meta.status === "not_started" ? "in_progress" : meta.status,
        startedAt: attempt.startedAt.toISOString(),
        lastSavedAt: meta.lastSavedAt || null,
        timeLimitSeconds: meta.timeLimitSeconds,
        timeSpentSeconds: meta.timeSpentSeconds,
        draftAnswers: draftAnswersFromRows(attempt.answers),
      },
    },
  };
}

export async function saveReadingDraftAnswers(input: { userId: string; attemptId: string; answers: Record<string, string>; timeSpentSeconds?: number }): Promise<ServiceResult<{ saved: number; lastSavedAt: string }>> {
  const attempt = await getOwnedAttempt(input.userId, input.attemptId);
  if (!attempt) return { ok: false, code: "ATTEMPT_NOT_FOUND", message: "Reading attempt was not found." };
  if (attempt.submittedAt) return { ok: false, code: "ATTEMPT_LOCKED", message: "Submitted Reading attempts cannot be edited." };
  const meta = parseMeta(attempt.analyticsJson);
  if (!meta) return { ok: false, code: "ATTEMPT_METADATA_INVALID", message: "Reading attempt metadata is invalid." };
  const safeAttempt = getSafeReadingAttempt(meta.testCode);
  if (!safeAttempt) return { ok: false, code: "READING_TEST_NOT_FOUND", message: "Reading test is unavailable." };

  let saved = 0;
  for (const [number, answer] of Object.entries(input.answers || {})) {
    const questionId = toAnswerQuestionId(safeAttempt, number);
    const existing = await prisma.attemptAnswer.findFirst({ where: { attemptId: attempt.id, questionId } });
    const data = {
      studentAnswer: String(answer ?? ""),
      normalizedStudentAnswer: String(answer ?? "").trim().toLowerCase(),
    };
    if (existing) await prisma.attemptAnswer.update({ where: { id: existing.id }, data });
    else await prisma.attemptAnswer.create({ data: { attemptId: attempt.id, questionId, ...data } });
    saved += 1;
  }

  const lastSavedAt = new Date().toISOString();
  await prisma.studentAttempt.update({
    where: { id: attempt.id },
    data: {
      analyticsJson: safeJson({
        ...meta,
        status: "in_progress",
        lastSavedAt,
        timeSpentSeconds: Math.max(0, Math.round(input.timeSpentSeconds ?? meta.timeSpentSeconds ?? 0)),
      }),
    },
  });

  await recordAuditEvent({ eventType: "draft_saved", actorUserId: input.userId, actorRole: "student", entityType: "student_attempt", entityId: attempt.id, status: "completed", metadata: { skill: "reading", saved } });
  return { ok: true, data: { saved, lastSavedAt } };
}

export async function submitReadingAttempt(input: { userId: string; attemptId: string; answers: Record<string, string>; timeSpentSeconds?: number }): Promise<ServiceResult<ReadingReviewDTO>> {
  const attempt = await getOwnedAttempt(input.userId, input.attemptId);
  if (!attempt) return { ok: false, code: "ATTEMPT_NOT_FOUND", message: "Reading attempt was not found." };
  const meta = parseMeta(attempt.analyticsJson);
  if (!meta) return { ok: false, code: "ATTEMPT_METADATA_INVALID", message: "Reading attempt metadata is invalid." };
  if (attempt.submittedAt) return getReadingAttemptReviewDTO({ userId: input.userId, attemptId: input.attemptId });

  const safeAttempt = getSafeReadingAttempt(meta.testCode);
  if (!safeAttempt) return { ok: false, code: "READING_TEST_NOT_FOUND", message: "Reading test is unavailable." };

  const mergedAnswers = { ...draftAnswersFromRows(attempt.answers), ...(input.answers || {}) };
  const scored = scoreReadingAttempt({ testId: meta.testCode, answers: mergedAnswers, timeSpentSeconds: input.timeSpentSeconds });
  if (!scored) {
    await recordAuditEvent({ eventType: "scoring_failed", actorUserId: input.userId, actorRole: "student", entityType: "student_attempt", entityId: attempt.id, status: "failed", metadata: { skill: "reading", testCode: meta.testCode } });
    return { ok: false, code: "SCORING_FAILED", message: "Reading attempt could not be scored." };
  }

  for (const row of scored.results) {
    const questionId = row.id;
    const existing = await prisma.attemptAnswer.findFirst({ where: { attemptId: attempt.id, questionId } });
    const data = {
      studentAnswer: row.learnerAnswer,
      normalizedStudentAnswer: row.learnerAnswer.trim().toLowerCase(),
      isCorrect: row.correct,
      scoreAwarded: row.correct ? 1 : 0,
      reasonCode: row.correct ? "correct" : "incorrect_or_blank",
      reviewPayloadJson: safeJson(row),
    };
    if (existing) await prisma.attemptAnswer.update({ where: { id: existing.id }, data });
    else await prisma.attemptAnswer.create({ data: { attemptId: attempt.id, questionId, ...data } });
  }

  const submittedAt = new Date();
  const timeSpentSeconds = Math.max(0, Math.round(input.timeSpentSeconds ?? meta.timeSpentSeconds ?? 0));
  await prisma.studentAttempt.update({
    where: { id: attempt.id },
    data: {
      submittedAt,
      rawScore: scored.rawScore,
      maxScore: scored.total,
      estimatedBand: scored.estimatedBand,
      analyticsJson: safeJson({
        ...meta,
        status: "review_available",
        submittedAt: submittedAt.toISOString(),
        reviewAvailable: true,
        timeSpentSeconds,
        lastSavedAt: submittedAt.toISOString(),
      }),
    },
  });

  await recordAuditEvent({ eventType: "attempt_submitted", actorUserId: input.userId, actorRole: "student", entityType: "student_attempt", entityId: attempt.id, status: "completed", metadata: { skill: "reading", rawScore: scored.rawScore, maxScore: scored.total } });
  await recordAuditEvent({ eventType: "scoring_completed", actorUserId: input.userId, actorRole: "student", entityType: "student_attempt", entityId: attempt.id, status: "completed", metadata: { skill: "reading", rawScore: scored.rawScore, maxScore: scored.total } });
  const review = await getReadingAttemptReviewDTO({ userId: input.userId, attemptId: input.attemptId });
  return review.ok ? review : { ok: false, code: "REVIEW_BUILD_FAILED", message: "Reading review could not be created." };
}

export async function getReadingAttemptReviewDTO(input: { userId: string; attemptId: string }): Promise<ServiceResult<ReadingReviewDTO>> {
  const attempt = await getOwnedAttempt(input.userId, input.attemptId);
  if (!attempt) return { ok: false, code: "ATTEMPT_NOT_FOUND", message: "Reading attempt was not found." };
  const meta = parseMeta(attempt.analyticsJson);
  if (!meta) return { ok: false, code: "ATTEMPT_METADATA_INVALID", message: "Reading attempt metadata is invalid." };
  if (!attempt.submittedAt) return { ok: false, code: "REVIEW_LOCKED", message: "Submit this Reading attempt before opening review." };

  const safeAttempt = getSafeReadingAttempt(meta.testCode);
  if (!safeAttempt) return { ok: false, code: "READING_TEST_NOT_FOUND", message: "Reading test is unavailable." };

  let results = attempt.answers
    .map((answer) => parseJsonObject(answer.reviewPayloadJson) as unknown)
    .filter((value): value is ReadingScoreResult["results"][number] => Boolean(value && typeof value === "object" && "number" in (value as Record<string, unknown>)));

  if (results.length !== safeAttempt.questions.length) {
    const fallback = scoreReadingAttempt({ testId: meta.testCode, answers: draftAnswersFromRows(attempt.answers), timeSpentSeconds: meta.timeSpentSeconds });
    results = fallback?.results || results;
  }

  results.sort((a, b) => a.number - b.number);
  const rawScore = typeof attempt.rawScore === "number" ? attempt.rawScore : results.filter((row) => row.correct).length;
  const maxScore = typeof attempt.maxScore === "number" ? attempt.maxScore : safeAttempt.questions.length;
  const estimatedBand = typeof attempt.estimatedBand === "number" ? attempt.estimatedBand : 0;
  const review: ReadingScoreResult = {
    ok: true,
    testId: meta.testCode,
    timeSpentSeconds: meta.timeSpentSeconds,
    rawScore,
    total: maxScore,
    estimatedBand,
    results,
  };

  return {
    ok: true,
    data: {
      attemptId: attempt.id,
      testId: meta.testId,
      testCode: meta.testCode,
      status: "review_available",
      startedAt: attempt.startedAt.toISOString(),
      submittedAt: attempt.submittedAt.toISOString(),
      timeSpentSeconds: meta.timeSpentSeconds,
      rawScore,
      maxScore,
      estimatedBand,
      review,
    },
  };
}



