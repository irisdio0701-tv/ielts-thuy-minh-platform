import { prisma } from "@/lib/prisma";
import { recordAuditEvent } from "@/modules/ops/auditEvent";
import { buildAnswerKey, normalizeAnswer, scoreObjectiveAnswer } from "@/modules/question-bank/answerKeySystem";
import { getQuestionById } from "@/modules/question-bank/ieltsQuestionBank";
import { validateMockTestForPublish } from "./mockTestPublishValidator";
import { buildScoreReport } from "./mockTestEngine";

type ServiceResult<T> = { ok: true; data: T } | { ok: false; code: string; message: string; details?: unknown };

type TestQuestionRow = {
  mockTestId: string;
  sectionId: string;
  questionId: string;
  sortOrder: number;
};

type TestSectionRow = {
  id: string;
  mockTestId: string;
  skill: string;
  title: string;
  timeLimitMinutes: number;
  sortOrder: number;
  settingsJson: string;
};

type ModuleProgress = {
  status: string;
  startedAt?: string;
  submittedAt?: string;
  timeSpentSeconds?: number;
  rawScore?: number;
  maxScore?: number;
  feedbackStatus?: "pending" | "ai_ready" | "teacher_reviewed" | "unavailable";
};

function safeJson(value: unknown) {
  return JSON.stringify(value ?? {});
}

function parseJson(value: string | null | undefined) {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function moduleOrder(sections: TestSectionRow[]) {
  const order: string[] = [];
  for (const section of sections.sort((a, b) => a.sortOrder - b.sortOrder)) {
    if (!order.includes(section.skill)) order.push(section.skill);
  }
  return order;
}

function moduleSubmitted(progress?: ModuleProgress) {
  return Boolean(progress && (
    progress.status.endsWith("_submitted")
    || ["submitted", "feedback_pending", "ai_ready", "teacher_reviewed", "review_available", "completed"].includes(progress.status)
  ));
}

function finalReviewStatuses() {
  return ["submitted", "scored", "reviewed", "feedback_pending", "completed", "review_available"];
}

function sessionReviewAvailable(status: string) {
  return finalReviewStatuses().includes(status);
}

function readModuleProgress(metadata: Record<string, unknown>, sections: TestSectionRow[]) {
  const raw = metadata.modules && typeof metadata.modules === "object" && !Array.isArray(metadata.modules)
    ? metadata.modules as Record<string, ModuleProgress>
    : {};
  const modules: Record<string, ModuleProgress> = {};
  for (const skill of moduleOrder(sections)) {
    modules[skill] = raw[skill] || { status: "not_started" };
  }
  return modules;
}

function firstIncompleteSkill(sections: TestSectionRow[], modules: Record<string, ModuleProgress>) {
  return moduleOrder(sections).find((skill) => !moduleSubmitted(modules[skill])) || null;
}

function initialiseModules(sections: TestSectionRow[]) {
  const now = new Date().toISOString();
  const order = moduleOrder(sections);
  const modules: Record<string, ModuleProgress> = {};
  order.forEach((skill, index) => {
    modules[skill] = index === 0 ? { status: `${skill}_in_progress`, startedAt: now } : { status: "not_started" };
  });
  return modules;
}

function sectionTimeLimitForSkill(sections: TestSectionRow[], skill: string) {
  return sections.find((section) => section.skill === skill)?.timeLimitMinutes ?? 0;
}

async function getPublishedMockTest(mockTestId: string) {
  return prisma.prodMockTest.findFirst({
    where: { id: mockTestId, status: "published" },
  });
}

async function getMockSections(mockTestId: string) {
  return prisma.prodMockTestSection.findMany({
    where: { mockTestId },
    orderBy: { sortOrder: "asc" },
  }) as Promise<TestSectionRow[]>;
}

async function getMockQuestions(mockTestId: string) {
  return prisma.prodMockTestQuestion.findMany({
    where: { mockTestId },
    orderBy: { sortOrder: "asc" },
  }) as Promise<TestQuestionRow[]>;
}

function scoreIfObjective(questionId: string, answerText: string | null | undefined) {
  const question = getQuestionById(questionId);
  if (!question || !["reading", "listening"].includes(question.skill)) {
    return {
      isCorrect: null,
      scoreAwarded: null,
      normalizedAnswer: answerText?.trim() || null,
      reasonCode: "not_objective_auto_scored",
    };
  }

  const key = buildAnswerKey(question);
  const scored = scoreObjectiveAnswer(answerText || "", key);
  return {
    isCorrect: scored.correct,
    scoreAwarded: scored.score_awarded,
    normalizedAnswer: normalizeAnswer(answerText || "", key),
    reasonCode: scored.reason_code,
  };
}

export async function startOrResumeMockTestSession(input: { studentId: string; mockTestId: string }) {
  const mockTest = await getPublishedMockTest(input.mockTestId);
  if (!mockTest) {
    await recordAuditEvent({
      eventType: "invalid_mock_start_blocked",
      actorUserId: input.studentId,
      entityType: "mock_test",
      entityId: input.mockTestId,
      status: "blocked",
      errorMessage: "Mock test is not published or is not available to students.",
    });
    return {
      ok: false,
      code: "MOCK_TEST_NOT_AVAILABLE",
      message: "This mock test is not published or is not available to students.",
    } satisfies ServiceResult<never>;
  }

  const sections = await getMockSections(mockTest.id);
  const questions = await getMockQuestions(mockTest.id);
  if (!sections.length || !questions.length) {
    await recordAuditEvent({
      eventType: "invalid_mock_start_blocked",
      actorUserId: input.studentId,
      entityType: "mock_test",
      entityId: mockTest.id,
      status: "blocked",
      metadata: { sectionCount: sections.length, questionCount: questions.length },
      errorMessage: "Mock test has no persisted sections or linked questions.",
    });
    return {
      ok: false,
      code: "MOCK_TEST_INCOMPLETE",
      message: "This mock test has no persisted sections or linked questions.",
    } satisfies ServiceResult<never>;
  }

  const readiness = await validateMockTestForPublish(mockTest.id);
  if (!readiness.canPublish) {
    await recordAuditEvent({
      eventType: "invalid_mock_start_blocked",
      actorUserId: input.studentId,
      entityType: "mock_test",
      entityId: mockTest.id,
      status: "blocked",
      metadata: {
        missing: readiness.missing,
        warnings: readiness.warnings,
        moduleStatus: readiness.moduleStatus,
      },
      errorMessage: "Mock test failed learner-ready validation.",
    });
    return {
      ok: false,
      code: "MOCK_TEST_NOT_READY",
      message: "This mock test is not ready for learners.",
      details: readiness,
    } satisfies ServiceResult<never>;
  }

  const existing = await prisma.prodTestSession.findFirst({
    where: {
      studentId: input.studentId,
      mockTestId: mockTest.id,
      status: { notIn: finalReviewStatuses() },
    },
    orderBy: { updatedAt: "desc" },
  });

  if (existing) {
    await recordAuditEvent({
      eventType: "mock_started",
      actorUserId: input.studentId,
      entityType: "mock_test_session",
      entityId: existing.id,
      status: "started",
      metadata: {
        mockTestId: mockTest.id,
        resumed: true,
        currentSection: existing.currentSection,
        sessionStatus: existing.status,
      },
    });
    return {
      ok: true,
      data: {
        sessionId: existing.id,
        status: existing.status,
        resumed: true,
        currentSection: existing.currentSection,
        timeRemaining: existing.timeRemaining,
        mockTestId: mockTest.id,
      },
    } satisfies ServiceResult<unknown>;
  }

  const firstSection = sections[0];
  const modules = initialiseModules(sections);
  const session = await prisma.prodTestSession.create({
    data: {
      studentId: input.studentId,
      mockTestId: mockTest.id,
      status: `${firstSection.skill}_in_progress`,
      currentSection: firstSection.skill,
      timeRemaining: firstSection.timeLimitMinutes * 60,
      metadataJson: safeJson({
        startedFrom: "student_mock_test_start_api",
        firstSectionId: firstSection.id,
        sectionCount: sections.length,
        questionCount: questions.length,
        modules,
        moduleOrder: moduleOrder(sections),
      }),
    },
  });

  await recordAuditEvent({
    eventType: "mock_started",
    actorUserId: input.studentId,
    entityType: "mock_test_session",
    entityId: session.id,
    status: "started",
    metadata: {
      mockTestId: mockTest.id,
      resumed: false,
      firstModule: firstSection.skill,
      sectionCount: sections.length,
      questionCount: questions.length,
    },
  });
  await recordAuditEvent({
    eventType: "mock_module_started",
    actorUserId: input.studentId,
    entityType: "mock_test_session",
    entityId: session.id,
    status: "started",
    metadata: {
      mockTestId: mockTest.id,
      skill: firstSection.skill,
      sectionId: firstSection.id,
    },
  });

  return {
    ok: true,
    data: {
      sessionId: session.id,
      status: session.status,
      resumed: false,
      currentSection: session.currentSection,
      timeRemaining: session.timeRemaining,
      mockTestId: mockTest.id,
    },
  } satisfies ServiceResult<unknown>;
}

export async function saveMockTestAnswer(input: {
  studentId: string;
  sessionId: string;
  questionId: string;
  answerText?: string | null;
  timeSpentSeconds?: number | null;
  timeRemaining?: number | null;
  flagged?: boolean;
}) {
  const session = await prisma.prodTestSession.findFirst({
    where: { id: input.sessionId, studentId: input.studentId },
  });

  if (!session) {
    return { ok: false, code: "SESSION_NOT_FOUND", message: "Mock-test session was not found." } satisfies ServiceResult<never>;
  }
  if (sessionReviewAvailable(session.status)) {
    return {
      ok: false,
      code: "SESSION_LOCKED",
      message: "This mock-test session has already been submitted and cannot be edited.",
    } satisfies ServiceResult<never>;
  }

  const linked = await prisma.prodMockTestQuestion.findFirst({
    where: { mockTestId: session.mockTestId, questionId: input.questionId },
  });
  if (!linked) {
    return {
      ok: false,
      code: "QUESTION_NOT_IN_TEST",
      message: "The submitted question is not part of this mock test.",
    } satisfies ServiceResult<never>;
  }

  const sections = await getMockSections(session.mockTestId);
  const section = sections.find((candidate) => candidate.id === linked.sectionId);
  const metadata = parseJson(session.metadataJson) as Record<string, unknown>;
  const modules = readModuleProgress(metadata, sections);
  const activeSkill = firstIncompleteSkill(sections, modules);
  if (!section || !activeSkill || section.skill !== activeSkill || moduleSubmitted(modules[section.skill])) {
    return {
      ok: false,
      code: "MODULE_LOCKED",
      message: "This module is locked. Complete the current mock-test module before editing another module.",
    } satisfies ServiceResult<never>;
  }

  const saved = await prisma.prodStudentAnswer.upsert({
    where: { sessionId_questionId: { sessionId: session.id, questionId: input.questionId } },
    update: {
      answerText: input.answerText ?? null,
      isCorrect: null,
      scoreAwarded: null,
      flagged: Boolean(input.flagged),
      timeSpentSeconds: input.timeSpentSeconds ?? undefined,
    },
    create: {
      sessionId: session.id,
      studentId: input.studentId,
      questionId: input.questionId,
      answerText: input.answerText ?? null,
      isCorrect: null,
      scoreAwarded: null,
      flagged: Boolean(input.flagged),
      timeSpentSeconds: input.timeSpentSeconds ?? undefined,
    },
  });

  if (typeof input.timeRemaining === "number" && Number.isFinite(input.timeRemaining)) {
    await prisma.prodTestSession.update({
      where: { id: session.id },
      data: {
        timeRemaining: Math.max(0, Math.round(input.timeRemaining)),
        status: `${activeSkill}_in_progress`,
        currentSection: activeSkill,
      },
    });
  }

  await recordAuditEvent({
    eventType: "draft_saved",
    actorUserId: input.studentId,
    entityType: "mock_test_session",
    entityId: session.id,
    status: "completed",
    metadata: {
      mockTestId: session.mockTestId,
      skill: activeSkill,
      questionId: input.questionId,
      answerId: saved.id,
      flagged: Boolean(input.flagged),
      timeRemaining: typeof input.timeRemaining === "number" ? Math.max(0, Math.round(input.timeRemaining)) : null,
    },
  });

  return {
    ok: true,
    data: {
      answerId: saved.id,
      sessionId: saved.sessionId,
      questionId: saved.questionId,
      savedAt: saved.updatedAt.toISOString(),
    },
  } satisfies ServiceResult<unknown>;
}

export async function updateMockTestSessionHeartbeat(input: {
  studentId: string;
  sessionId: string;
  timeRemaining?: number | null;
  currentSection?: string | null;
}) {
  const session = await prisma.prodTestSession.findFirst({
    where: { id: input.sessionId, studentId: input.studentId },
  });

  if (!session) {
    return { ok: false, code: "SESSION_NOT_FOUND", message: "Mock-test session was not found." } satisfies ServiceResult<never>;
  }
  if (sessionReviewAvailable(session.status)) {
    return {
      ok: false,
      code: "SESSION_LOCKED",
      message: "This mock-test session has already been submitted and cannot be edited.",
    } satisfies ServiceResult<never>;
  }

  const sections = await getMockSections(session.mockTestId);
  const metadata = parseJson(session.metadataJson) as Record<string, unknown>;
  const modules = readModuleProgress(metadata, sections);
  const activeSkill = firstIncompleteSkill(sections, modules);
  const updated = await prisma.prodTestSession.update({
    where: { id: session.id },
    data: {
      timeRemaining: typeof input.timeRemaining === "number" && Number.isFinite(input.timeRemaining)
        ? Math.max(0, Math.round(input.timeRemaining))
        : undefined,
      currentSection: activeSkill || input.currentSection || undefined,
      status: activeSkill ? `${activeSkill}_in_progress` : session.status,
    },
  });

  return {
    ok: true,
    data: {
      sessionId: updated.id,
      timeRemaining: updated.timeRemaining,
      currentSection: updated.currentSection,
      updatedAt: updated.updatedAt.toISOString(),
    },
  } satisfies ServiceResult<unknown>;
}

export async function submitMockTestModule(input: { studentId: string; sessionId: string; skill: string; timeSpentSeconds?: number | null }) {
  const session = await prisma.prodTestSession.findFirst({
    where: { id: input.sessionId, studentId: input.studentId },
  });
  if (!session) {
    return { ok: false, code: "SESSION_NOT_FOUND", message: "Mock-test session was not found." } satisfies ServiceResult<never>;
  }
  if (sessionReviewAvailable(session.status)) {
    return {
      ok: false,
      code: "SESSION_ALREADY_REVIEWABLE",
      message: "This mock-test session has already reached final review.",
    } satisfies ServiceResult<never>;
  }

  const [sections, questions, answers] = await Promise.all([
    getMockSections(session.mockTestId),
    getMockQuestions(session.mockTestId),
    prisma.prodStudentAnswer.findMany({ where: { sessionId: session.id } }),
  ]);
  const skill = input.skill.trim().toLowerCase();
  const metadata = parseJson(session.metadataJson) as Record<string, unknown>;
  const modules = readModuleProgress(metadata, sections);
  const activeSkill = firstIncompleteSkill(sections, modules);
  if (!activeSkill || skill !== activeSkill) {
    return {
      ok: false,
      code: "MODULE_ORDER_BLOCKED",
      message: `The current module is ${activeSkill || "complete"}. Submit modules in order.`,
      details: { activeSkill },
    } satisfies ServiceResult<never>;
  }

  const sectionIds = sections.filter((section) => section.skill === skill).map((section) => section.id);
  const moduleQuestions = questions.filter((question) => sectionIds.includes(question.sectionId));
  const answerByQuestion = new Map(answers.map((answer) => [answer.questionId, answer]));
  let rawScore = 0;
  let maxScore = 0;
  const unanswered: string[] = [];
  for (const row of moduleQuestions) {
    const question = getQuestionById(row.questionId);
    const answer = answerByQuestion.get(row.questionId);
    if (!answer?.answerText?.trim()) unanswered.push(row.questionId);
    if (question && ["reading", "listening"].includes(question.skill)) {
      const score = scoreIfObjective(row.questionId, answer?.answerText || "");
      rawScore += score.scoreAwarded ?? 0;
      maxScore += 1;
      if (answer) {
        await prisma.prodStudentAnswer.update({
          where: { id: answer.id },
          data: { isCorrect: score.isCorrect, scoreAwarded: score.scoreAwarded },
        });
      }
    }
  }

  const submittedAt = new Date().toISOString();
  modules[skill] = {
    ...(modules[skill] || {}),
    status: `${skill}_submitted`,
    submittedAt,
    timeSpentSeconds: Math.max(0, Math.round(input.timeSpentSeconds ?? 0)),
    rawScore: maxScore ? rawScore : undefined,
    maxScore: maxScore || undefined,
    feedbackStatus: ["writing", "speaking"].includes(skill) ? "pending" : undefined,
  };
  const nextSkill = firstIncompleteSkill(sections, modules);
  if (nextSkill) {
    modules[nextSkill] = {
      ...(modules[nextSkill] || {}),
      status: `${nextSkill}_in_progress`,
      startedAt: modules[nextSkill]?.startedAt || submittedAt,
    };
  }
  const rawScores = {
    ...(metadata.rawScores && typeof metadata.rawScores === "object" ? metadata.rawScores as Record<string, unknown> : {}),
    [skill]: maxScore ? { raw: rawScore, max: maxScore } : { status: "feedback_pending" },
  };
  const allSubmitted = !nextSkill;
  const report = allSubmitted ? buildScoreReport({
    listeningRaw: typeof (rawScores.listening as any)?.raw === "number" ? (rawScores.listening as any).raw : undefined,
    readingRaw: typeof (rawScores.reading as any)?.raw === "number" ? (rawScores.reading as any).raw : undefined,
  }) : undefined;
  const updated = await prisma.prodTestSession.update({
    where: { id: session.id },
    data: {
      status: allSubmitted ? "review_available" : `${nextSkill}_in_progress`,
      currentSection: nextSkill,
      submittedAt: allSubmitted ? new Date() : null,
      timeRemaining: nextSkill ? sectionTimeLimitForSkill(sections, nextSkill) * 60 : 0,
      scoreReportId: allSubmitted ? `mock_report_${session.id}` : session.scoreReportId,
      metadataJson: safeJson({
        ...metadata,
        modules,
        moduleOrder: moduleOrder(sections),
        rawScores,
        scoreReport: report || metadata.scoreReport || null,
        unansweredByModule: {
          ...(metadata.unansweredByModule && typeof metadata.unansweredByModule === "object" ? metadata.unansweredByModule as Record<string, unknown> : {}),
          [skill]: unanswered,
        },
        reviewAvailable: allSubmitted,
      }),
    },
  });

  await recordAuditEvent({
    eventType: "module_submitted",
    actorUserId: input.studentId,
    entityType: "mock_test_session",
    entityId: session.id,
    previousStatus: session.status,
    newStatus: updated.status,
    status: "completed",
    metadata: {
      mockTestId: session.mockTestId,
      skill,
      rawScore: maxScore ? rawScore : null,
      maxScore: maxScore || null,
      unansweredCount: unanswered.length,
      feedbackStatus: ["writing", "speaking"].includes(skill) ? "pending" : null,
      nextSkill,
    },
  });
  await recordAuditEvent({
    eventType: "mock_module_submitted",
    actorUserId: input.studentId,
    entityType: "mock_test_session",
    entityId: session.id,
    previousStatus: session.status,
    newStatus: updated.status,
    status: "completed",
    metadata: {
      mockTestId: session.mockTestId,
      skill,
      rawScore: maxScore ? rawScore : null,
      maxScore: maxScore || null,
      unansweredCount: unanswered.length,
      nextSkill,
    },
  });
  if (nextSkill) {
    await recordAuditEvent({
      eventType: "mock_module_started",
      actorUserId: input.studentId,
      entityType: "mock_test_session",
      entityId: session.id,
      previousStatus: session.status,
      newStatus: updated.status,
      status: "started",
      metadata: {
        mockTestId: session.mockTestId,
        skill: nextSkill,
      },
    });
  }

  if (allSubmitted) {
    await recordAuditEvent({
      eventType: "final_review_unlocked",
      actorUserId: input.studentId,
      entityType: "mock_test_session",
      entityId: session.id,
      previousStatus: session.status,
      newStatus: updated.status,
      status: "completed",
      metadata: {
        mockTestId: session.mockTestId,
        moduleOrder: moduleOrder(sections),
        rawScores,
      },
    });
  }

  return {
    ok: true,
    data: {
      sessionId: updated.id,
      submittedSkill: skill,
      status: updated.status,
      currentSection: updated.currentSection,
      reviewAvailable: allSubmitted,
      rawScore: maxScore ? rawScore : null,
      maxScore: maxScore || null,
      feedbackStatus: ["writing", "speaking"].includes(skill) ? "pending" : null,
      unansweredQuestionIds: unanswered,
    },
  } satisfies ServiceResult<unknown>;
}

export async function submitMockTestSession(input: { studentId: string; sessionId: string }) {
  const session = await prisma.prodTestSession.findFirst({
    where: { id: input.sessionId, studentId: input.studentId },
  });
  if (!session) {
    return { ok: false, code: "SESSION_NOT_FOUND", message: "Mock-test session was not found." } satisfies ServiceResult<never>;
  }
  if (sessionReviewAvailable(session.status)) {
    return {
      ok: false,
      code: "SESSION_ALREADY_SUBMITTED",
      message: "This mock-test session has already been submitted.",
    } satisfies ServiceResult<never>;
  }

  const [questions, answers] = await Promise.all([
    getMockQuestions(session.mockTestId),
    prisma.prodStudentAnswer.findMany({ where: { sessionId: session.id } }),
  ]);

  const answerByQuestion = new Map(answers.map((answer) => [answer.questionId, answer]));
  let listeningRaw = 0;
  let readingRaw = 0;
  let listeningMax = 0;
  let readingMax = 0;
  const unanswered: string[] = [];

  for (const row of questions) {
    const question = getQuestionById(row.questionId);
    const answer = answerByQuestion.get(row.questionId);
    if (!answer?.answerText?.trim()) unanswered.push(row.questionId);
    if (!question || !["reading", "listening"].includes(question.skill)) continue;
    const score = scoreIfObjective(row.questionId, answer?.answerText || "");
    if (question.skill === "listening") {
      listeningRaw += score.scoreAwarded ?? 0;
      listeningMax += 1;
    }
    if (question.skill === "reading") {
      readingRaw += score.scoreAwarded ?? 0;
      readingMax += 1;
    }
    if (answer) {
      await prisma.prodStudentAnswer.update({
        where: { id: answer.id },
        data: { isCorrect: score.isCorrect, scoreAwarded: score.scoreAwarded },
      });
    }
  }

  const report = buildScoreReport({
    listeningRaw: listeningMax ? listeningRaw : undefined,
    readingRaw: readingMax ? readingRaw : undefined,
  });
  const scoreReportId = `mock_report_${session.id}`;
  const metadata = {
    ...parseJson(session.metadataJson),
    submittedFrom: "student_mock_test_submit_api",
    scoreReport: report,
    rawScores: {
      listening: { raw: listeningRaw, max: listeningMax },
      reading: { raw: readingRaw, max: readingMax },
    },
    unansweredQuestionIds: unanswered,
  };

  const updated = await prisma.prodTestSession.update({
    where: { id: session.id },
    data: {
      status: "review_available",
      submittedAt: new Date(),
      timeRemaining: 0,
      scoreReportId,
      metadataJson: safeJson(metadata),
    },
  });

  return {
    ok: true,
    data: {
      sessionId: updated.id,
      status: updated.status,
      submittedAt: updated.submittedAt?.toISOString() || null,
      scoreReportId,
      report,
      unansweredQuestionIds: unanswered,
    },
  } satisfies ServiceResult<unknown>;
}

export async function getMockTestSessionDetail(input: { studentId: string; sessionId: string }) {
  const session = await prisma.prodTestSession.findFirst({
    where: { id: input.sessionId, studentId: input.studentId },
  });
  if (!session) return null;

  const [mockTest, sections, questions, answers] = await Promise.all([
    prisma.prodMockTest.findUnique({ where: { id: session.mockTestId } }),
    getMockSections(session.mockTestId),
    getMockQuestions(session.mockTestId),
    prisma.prodStudentAnswer.findMany({ where: { sessionId: session.id } }),
  ]);
  if (!mockTest) return null;

  const metadata = parseJson(session.metadataJson) as Record<string, unknown>;
  const modules = readModuleProgress(metadata, sections);
  const submitted = sessionReviewAvailable(session.status);
  const answerByQuestion = new Map(answers.map((answer) => [answer.questionId, answer]));
  const questionDetails = questions.map((row) => {
    const question = getQuestionById(row.questionId);
    const answer = answerByQuestion.get(row.questionId);
    const section = sections.find((candidate) => candidate.id === row.sectionId);
    const sectionSubmitted = section ? moduleSubmitted(modules[section.skill]) || submitted : submitted;
    const key = question && sectionSubmitted ? buildAnswerKey(question) : null;
    return {
      sectionId: row.sectionId,
      sortOrder: row.sortOrder,
      questionId: row.questionId,
      skill: question?.skill || "unknown",
      type: question?.type || "unknown",
      typeLabel: question?.typeLabel || "Question",
      prompt: question?.question || "Question content is unavailable.",
      passage: question?.skill === "reading" ? question.passage || null : null,
      audioPath: question?.skill === "listening" ? question.audioPath || null : null,
      transcript: question?.skill === "listening" && sectionSubmitted ? question.audioScript || null : null,
      topic: question?.topic || null,
      answerText: answer?.answerText || "",
      isCorrect: sectionSubmitted ? answer?.isCorrect ?? null : null,
      scoreAwarded: sectionSubmitted ? answer?.scoreAwarded ?? null : null,
      flagged: answer?.flagged || false,
      correctAnswer: key ? key.correct_answer : null,
      explanation: sectionSubmitted ? question?.explanation || null : null,
    };
  });

  const activeSkill = firstIncompleteSkill(sections, modules);
  return {
    session: {
      id: session.id,
      mockTestId: session.mockTestId,
      status: session.status,
      currentSection: session.currentSection,
      timeRemaining: session.timeRemaining,
      startedAt: session.startedAt.toISOString(),
      submittedAt: session.submittedAt?.toISOString() || null,
      scoreReportId: session.scoreReportId,
      submitted,
      activeSkill,
      modules,
    },
    mockTest: {
      id: mockTest.id,
      title: mockTest.title,
      testType: mockTest.testType,
      status: mockTest.status,
    },
    sections: sections.map((section) => ({
      ...section,
      moduleStatus: modules[section.skill]?.status || "not_started",
      submitted: moduleSubmitted(modules[section.skill]) || submitted,
      isCurrent: activeSkill === section.skill,
      isLocked: Boolean(activeSkill && activeSkill !== section.skill && !moduleSubmitted(modules[section.skill])),
      questions: questionDetails.filter((question) => question.sectionId === section.id),
    })),
    report: metadata.scoreReport || null,
    rawScores: metadata.rawScores || null,
    unansweredQuestionIds: Array.isArray(metadata.unansweredQuestionIds) ? metadata.unansweredQuestionIds : [],
  };
}
