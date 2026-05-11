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

function parseArray(value: string | null | undefined): unknown[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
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

function toIso(value: Date | string | null | undefined) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : value;
}

function average(values: Array<number | null | undefined>) {
  const usable = values.filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  if (!usable.length) return null;
  return Math.round((usable.reduce((sum, value) => sum + value, 0) / usable.length) * 100) / 100;
}

function normalizeSkill(value: string | null | undefined) {
  return String(value || "general").trim().toLowerCase();
}

function humanSkill(value: string) {
  const normalized = normalizeSkill(value);
  if (normalized.includes("listen")) return "Listening";
  if (normalized.includes("read")) return "Reading";
  if (normalized.includes("speak")) return "Speaking";
  if (normalized.includes("writ")) return "Writing";
  if (normalized.includes("vocab")) return "Vocabulary";
  if (normalized.includes("grammar")) return "Grammar";
  return normalized.replace(/(^|[_ -])\w/g, (match) => match.toUpperCase()).replace(/[_-]/g, " ");
}

type AttemptRow = {
  id: string;
  skill: string;
  mode: string;
  startedAt: Date;
  submittedAt: Date | null;
  rawScore: number | null;
  maxScore: number | null;
  estimatedBand: number | null;
  analyticsJson: string | null;
};

type AttemptAnswerRow = {
  id: string;
  attemptId: string;
  questionId: string;
  isCorrect: boolean | null;
  scoreAwarded: number | null;
  timeSpentSeconds: number | null;
  mistakeTagsJson: string | null;
};

type ScoringResultRow = {
  id: string;
  attemptId: string;
  skill: string;
  rawScore: number | null;
  estimatedBand: number | null;
  confidence: string;
  engineVersion: string;
  reasoningSummary: string | null;
  flagsJson: string | null;
  createdAt: Date;
};

type WritingRow = {
  id: string;
  taskId: string;
  wordCount: number;
  submittedAt: Date;
  estimatedBand: number | null;
  taskScore: number | null;
  coherenceCohesionScore: number | null;
  lexicalResourceScore: number | null;
  grammarScore: number | null;
  feedbackSummary: string | null;
  teacherReviewStatus: string;
};

type SpeakingRow = {
  id: string;
  questionId: string;
  duration: number;
  createdAt: Date;
  estimatedBand: number | null;
  fluencyScore: number | null;
  lexicalScore: number | null;
  grammarScore: number | null;
  pronunciationScore: number | null;
  feedbackSummary: string | null;
  reviewStatus: string;
};

type FeedbackRow = {
  id: string;
  submissionId: string | null;
  submissionType: string;
  feedbackText: string;
  scoreOverrideJson: string;
  createdAt: Date;
};

type StudyPlanRow = {
  id: string;
  targetBand: number;
  currentBand: number;
  deadline: Date | null;
  status: string;
  planJson: string;
  createdAt: Date;
  updatedAt: Date;
};

type StudyPlanTaskRow = {
  id: string;
  studyPlanId: string;
  skill: string;
  taskType: string;
  estimatedMinutes: number;
  difficulty: string;
  reason: string;
  status: string;
  dueDate: Date | null;
};

type PracticeQueueRow = {
  id: string;
  skill: string;
  taskType: string;
  estimatedMinutes: number;
  difficulty: string;
  reason: string;
  status: string;
  scheduledFor: Date;
};

type VocabReviewRow = {
  id: string;
  vocabEntryId: string;
  stage: string;
  dueAt: Date;
  lastScore: number | null;
  updatedAt: Date;
};

type VocabGameRow = {
  id: string;
  gameId: string;
  score: number;
  payloadJson: string | null;
  createdAt: Date;
};

export async function getStudentAnalyticsSourceData(studentId: string) {
  const [
    attempts,
    answers,
    scoringResults,
    writingSubmissions,
    speakingSubmissions,
    feedback,
    studyPlans,
    studyPlanTasks,
    practiceQueue,
    vocabReviews,
    vocabGames,
  ] = await Promise.all([
    findManySafely<AttemptRow>(
      prisma.studentAttempt,
      { where: { studentId }, orderBy: { startedAt: "desc" }, take: 200 },
      "StudentAttempt",
    ),
    findManySafely<AttemptAnswerRow>(
      prisma.attemptAnswer,
      { where: { attempt: { studentId } }, orderBy: { id: "desc" }, take: 1000 },
      "AttemptAnswer",
    ),
    findManySafely<ScoringResultRow>(
      prisma.scoringResult,
      { where: { attempt: { studentId } }, orderBy: { createdAt: "desc" }, take: 200 },
      "ScoringResult",
    ),
    findManySafely<WritingRow>(
      prisma.prodWritingSubmission,
      { where: { studentId }, orderBy: { submittedAt: "desc" }, take: 100 },
      "ProdWritingSubmission",
    ),
    findManySafely<SpeakingRow>(
      prisma.prodSpeakingSubmission,
      { where: { studentId }, orderBy: { createdAt: "desc" }, take: 100 },
      "ProdSpeakingSubmission",
    ),
    findManySafely<FeedbackRow>(
      prisma.prodTeacherFeedback,
      { where: { studentId, visibleToStudent: true }, orderBy: { createdAt: "desc" }, take: 100 },
      "ProdTeacherFeedback",
    ),
    findManySafely<StudyPlanRow>(
      prisma.studyPlan,
      { where: { studentId }, orderBy: { updatedAt: "desc" }, take: 10 },
      "StudyPlan",
    ),
    findManySafely<StudyPlanTaskRow>(
      prisma.studyPlanTask,
      { where: { studyPlan: { studentId } }, orderBy: { dueDate: "asc" }, take: 100 },
      "StudyPlanTask",
    ),
    findManySafely<PracticeQueueRow>(
      prisma.practiceQueueTask,
      { where: { studentId }, orderBy: { scheduledFor: "asc" }, take: 100 },
      "PracticeQueueTask",
    ),
    findManySafely<VocabReviewRow>(
      prisma.vocabSrsReview,
      { where: { studentId }, orderBy: { dueAt: "asc" }, take: 200 },
      "VocabSrsReview",
    ),
    findManySafely<VocabGameRow>(
      prisma.vocabGameSession,
      { where: { studentId }, orderBy: { createdAt: "desc" }, take: 100 },
      "VocabGameSession",
    ),
  ]);

  return {
    attempts,
    answers,
    scoringResults,
    writingSubmissions,
    speakingSubmissions,
    feedback,
    studyPlans,
    studyPlanTasks,
    practiceQueue,
    vocabReviews,
    vocabGames,
  };
}

type StudentAnalyticsData = Awaited<ReturnType<typeof getStudentAnalyticsSourceData>>;

function buildSkillBreakdown(data: StudentAnalyticsData) {
  const skillMap = new Map<string, { attempts: number; submitted: number; correct: number; answered: number; totalScore: number; maxScore: number; bands: number[]; time: number }>();
  const attemptSkill = new Map(data.attempts.map((attempt) => [attempt.id, humanSkill(attempt.skill)]));

  for (const attempt of data.attempts) {
    const skill = humanSkill(attempt.skill);
    const current = skillMap.get(skill) || { attempts: 0, submitted: 0, correct: 0, answered: 0, totalScore: 0, maxScore: 0, bands: [], time: 0 };
    current.attempts += 1;
    if (attempt.submittedAt) current.submitted += 1;
    if (typeof attempt.rawScore === "number") current.totalScore += attempt.rawScore;
    if (typeof attempt.maxScore === "number") current.maxScore += attempt.maxScore;
    if (typeof attempt.estimatedBand === "number") current.bands.push(attempt.estimatedBand);
    skillMap.set(skill, current);
  }

  for (const answer of data.answers) {
    const skill = attemptSkill.get(answer.attemptId) || "General";
    const current = skillMap.get(skill) || { attempts: 0, submitted: 0, correct: 0, answered: 0, totalScore: 0, maxScore: 0, bands: [], time: 0 };
    current.answered += 1;
    if (answer.isCorrect === true) current.correct += 1;
    if (typeof answer.timeSpentSeconds === "number") current.time += answer.timeSpentSeconds;
    skillMap.set(skill, current);
  }

  return Array.from(skillMap.entries()).map(([skill, row]) => ({
    skill,
    attempts: row.attempts,
    submittedAttempts: row.submitted,
    answeredQuestions: row.answered,
    correctAnswers: row.correct,
    accuracyPercent: row.answered ? Math.round((row.correct / row.answered) * 100) : null,
    rawScorePercent: row.maxScore ? Math.round((row.totalScore / row.maxScore) * 100) : null,
    averageBand: average(row.bands),
    totalPracticeMinutes: Math.round(row.time / 60),
  })).sort((a, b) => a.skill.localeCompare(b.skill));
}

function buildRecentAttempts(data: StudentAnalyticsData, skillFilter?: string) {
  const filter = skillFilter ? normalizeSkill(skillFilter) : null;
  return data.attempts
    .filter((attempt) => !filter || normalizeSkill(attempt.skill).includes(filter))
    .slice(0, 25)
    .map((attempt) => ({
      id: attempt.id,
      skill: humanSkill(attempt.skill),
      mode: attempt.mode,
      status: attempt.submittedAt ? "submitted" : "in_progress",
      rawScore: attempt.rawScore,
      maxScore: attempt.maxScore,
      estimatedBand: attempt.estimatedBand,
      startedAt: toIso(attempt.startedAt),
      submittedAt: toIso(attempt.submittedAt),
      analytics: parseObject(attempt.analyticsJson),
    }));
}

function buildWeaknesses(data: StudentAnalyticsData) {
  const tags = new Map<string, { count: number; affectedQuestions: Set<string> }>();
  for (const answer of data.answers) {
    const parsed = parseArray(answer.mistakeTagsJson);
    for (const tag of parsed) {
      const label = String(tag || "").trim();
      if (!label) continue;
      const current = tags.get(label) || { count: 0, affectedQuestions: new Set<string>() };
      current.count += 1;
      current.affectedQuestions.add(answer.questionId);
      tags.set(label, current);
    }
  }

  const rows = Array.from(tags.entries()).map(([tag, value]) => ({
    tag,
    count: value.count,
    affectedQuestions: value.affectedQuestions.size,
    recommendedAction: `Review ${tag} examples, then complete a short targeted practice set.`,
  })).sort((a, b) => b.count - a.count);

  if (rows.length) return rows;

  const lowSkill = buildSkillBreakdown(data)
    .filter((skill) => typeof skill.accuracyPercent === "number")
    .sort((a, b) => (a.accuracyPercent || 0) - (b.accuracyPercent || 0))[0];

  return lowSkill ? [{
    tag: `${lowSkill.skill} accuracy`,
    count: lowSkill.answeredQuestions,
    affectedQuestions: lowSkill.answeredQuestions,
    recommendedAction: `Focus on ${lowSkill.skill} because its recent accuracy is ${lowSkill.accuracyPercent}%.`,
  }] : [];
}

function buildInsights(data: StudentAnalyticsData) {
  const skills = buildSkillBreakdown(data);
  const latestAttempt = data.attempts[0];
  const strongest = skills.filter((skill) => typeof skill.averageBand === "number").sort((a, b) => (b.averageBand || 0) - (a.averageBand || 0))[0];
  const weakest = skills.filter((skill) => typeof skill.averageBand === "number").sort((a, b) => (a.averageBand || 0) - (b.averageBand || 0))[0];
  const feedbackCount = data.feedback.length;

  return [
    latestAttempt ? {
      type: "recent_activity",
      title: "Most recent practice",
      message: `${humanSkill(latestAttempt.skill)} ${latestAttempt.mode} was ${latestAttempt.submittedAt ? "submitted" : "started"}${latestAttempt.estimatedBand ? ` with estimated band ${latestAttempt.estimatedBand}` : ""}.`,
      createdAt: toIso(latestAttempt.submittedAt || latestAttempt.startedAt),
    } : null,
    strongest ? {
      type: "strength",
      title: "Strongest skill evidence",
      message: `${strongest.skill} currently has the highest available average band evidence (${strongest.averageBand}).`,
      createdAt: null,
    } : null,
    weakest && weakest !== strongest ? {
      type: "priority",
      title: "Recommended focus",
      message: `${weakest.skill} has the lowest available band evidence (${weakest.averageBand}). Schedule targeted practice before the next mock test.`,
      createdAt: null,
    } : null,
    feedbackCount ? {
      type: "teacher_feedback",
      title: "Teacher feedback available",
      message: `${feedbackCount} released teacher feedback item${feedbackCount === 1 ? "" : "s"} can guide your next revision session.`,
      createdAt: toIso(data.feedback[0]?.createdAt),
    } : null,
  ].filter(Boolean);
}

function buildStudyPlan(data: StudentAnalyticsData) {
  const activePlan = data.studyPlans.find((plan) => plan.status === "active") || data.studyPlans[0] || null;
  const tasks = data.studyPlanTasks.map((task) => ({
    id: task.id,
    skill: humanSkill(task.skill),
    taskType: task.taskType,
    estimatedMinutes: task.estimatedMinutes,
    difficulty: task.difficulty,
    reason: task.reason,
    status: task.status,
    dueDate: toIso(task.dueDate),
  }));
  const queue = data.practiceQueue.map((task) => ({
    id: task.id,
    skill: humanSkill(task.skill),
    taskType: task.taskType,
    estimatedMinutes: task.estimatedMinutes,
    difficulty: task.difficulty,
    reason: task.reason,
    status: task.status,
    scheduledFor: toIso(task.scheduledFor),
  }));

  return {
    activePlan: activePlan ? {
      id: activePlan.id,
      targetBand: activePlan.targetBand,
      currentBand: activePlan.currentBand,
      deadline: toIso(activePlan.deadline),
      status: activePlan.status,
      plan: parseObject(activePlan.planJson),
      updatedAt: toIso(activePlan.updatedAt),
    } : null,
    tasks,
    practiceQueue: queue,
    nextRecommendations: [
      ...tasks.filter((task) => task.status !== "done").slice(0, 5),
      ...queue.filter((task) => task.status !== "done").slice(0, 5),
    ].slice(0, 8),
  };
}

function buildWriting(data: StudentAnalyticsData) {
  return {
    submissions: data.writingSubmissions.map((item) => ({
      id: item.id,
      taskId: item.taskId,
      wordCount: item.wordCount,
      submittedAt: toIso(item.submittedAt),
      estimatedBand: item.estimatedBand,
      criteria: {
        taskResponseOrAchievement: item.taskScore,
        coherenceCohesion: item.coherenceCohesionScore,
        lexicalResource: item.lexicalResourceScore,
        grammar: item.grammarScore,
      },
      feedbackSummary: item.feedbackSummary,
      teacherReviewStatus: item.teacherReviewStatus,
    })),
    metrics: {
      totalSubmissions: data.writingSubmissions.length,
      averageBand: average(data.writingSubmissions.map((item) => item.estimatedBand)),
      averageWordCount: average(data.writingSubmissions.map((item) => item.wordCount)),
      pendingTeacherReview: data.writingSubmissions.filter((item) => item.teacherReviewStatus !== "reviewed").length,
    },
  };
}

function buildSpeaking(data: StudentAnalyticsData) {
  return {
    submissions: data.speakingSubmissions.map((item) => ({
      id: item.id,
      questionId: item.questionId,
      durationSeconds: item.duration,
      submittedAt: toIso(item.createdAt),
      estimatedBand: item.estimatedBand,
      criteria: {
        fluency: item.fluencyScore,
        lexicalResource: item.lexicalScore,
        grammar: item.grammarScore,
        pronunciation: item.pronunciationScore,
      },
      feedbackSummary: item.feedbackSummary,
      reviewStatus: item.reviewStatus,
    })),
    metrics: {
      totalSubmissions: data.speakingSubmissions.length,
      averageBand: average(data.speakingSubmissions.map((item) => item.estimatedBand)),
      averageDurationSeconds: average(data.speakingSubmissions.map((item) => item.duration)),
      pendingReview: data.speakingSubmissions.filter((item) => !item.reviewStatus.includes("reviewed")).length,
    },
  };
}

function buildVocabulary(data: StudentAnalyticsData) {
  return {
    srsReviews: data.vocabReviews.map((item) => ({
      id: item.id,
      vocabEntryId: item.vocabEntryId,
      stage: item.stage,
      dueAt: toIso(item.dueAt),
      lastScore: item.lastScore,
      updatedAt: toIso(item.updatedAt),
    })),
    gameSessions: data.vocabGames.map((item) => ({
      id: item.id,
      gameId: item.gameId,
      score: item.score,
      payload: parseObject(item.payloadJson),
      createdAt: toIso(item.createdAt),
    })),
    metrics: {
      dueReviews: data.vocabReviews.filter((item) => item.dueAt <= new Date()).length,
      totalReviews: data.vocabReviews.length,
      averageGameScore: average(data.vocabGames.map((item) => item.score)),
      totalGameSessions: data.vocabGames.length,
    },
  };
}

function buildProgress(data: StudentAnalyticsData) {
  const skills = buildSkillBreakdown(data);
  const bands = data.attempts.map((attempt) => attempt.estimatedBand).filter((value): value is number => typeof value === "number");
  return {
    metrics: {
      totalAttempts: data.attempts.length,
      submittedAttempts: data.attempts.filter((attempt) => attempt.submittedAt).length,
      totalAnsweredQuestions: data.answers.length,
      totalCorrectAnswers: data.answers.filter((answer) => answer.isCorrect === true).length,
      averageBand: average(bands),
      latestBand: bands[0] ?? null,
      releasedFeedbackItems: data.feedback.length,
    },
    skills,
    recentAttempts: buildRecentAttempts(data),
    scoringResults: data.scoringResults.slice(0, 25).map((result) => ({
      id: result.id,
      attemptId: result.attemptId,
      skill: humanSkill(result.skill),
      rawScore: result.rawScore,
      estimatedBand: result.estimatedBand,
      confidence: result.confidence,
      engineVersion: result.engineVersion,
      reasoningSummary: result.reasoningSummary,
      flags: parseObject(result.flagsJson),
      createdAt: toIso(result.createdAt),
    })),
  };
}

function buildSkillReport(data: StudentAnalyticsData, skill: string) {
  const displaySkill = humanSkill(skill);
  const recentAttempts = buildRecentAttempts(data, skill);
  const breakdown = buildSkillBreakdown(data).find((item) => item.skill === displaySkill) || null;
  return {
    skill: displaySkill,
    metrics: breakdown || {
      skill: displaySkill,
      attempts: 0,
      submittedAttempts: 0,
      answeredQuestions: 0,
      correctAnswers: 0,
      accuracyPercent: null,
      rawScorePercent: null,
      averageBand: null,
      totalPracticeMinutes: 0,
    },
    recentAttempts,
  };
}

export async function getStudentAnalyticsReport(studentId: string, section: string) {
  const data = await getStudentAnalyticsSourceData(studentId);
  const progress = buildProgress(data);
  const hasData = progress.metrics.totalAttempts > 0 || data.writingSubmissions.length > 0 || data.speakingSubmissions.length > 0 || data.studyPlans.length > 0 || data.practiceQueue.length > 0 || data.vocabReviews.length > 0;

  const base = {
    studentId,
    source: "persisted_student_learning_records",
    generatedAt: new Date().toISOString(),
    empty_state: hasData ? null : "No persisted student analytics are available yet. Complete scored practice, writing, speaking, vocabulary, or study-plan activities to populate this report.",
  };

  if (section === "insights") {
    return { ...base, section: "learning insights", items: buildInsights(data), metrics: progress.metrics };
  }
  if (section === "progress") {
    return { ...base, section: "progress analytics", items: progress.recentAttempts, metrics: progress.metrics, skills: progress.skills, scoringResults: progress.scoringResults };
  }
  if (section === "skills") {
    return { ...base, section: "skill analytics", items: progress.skills, metrics: progress.metrics };
  }
  if (section === "weaknesses") {
    return { ...base, section: "weakness analytics", items: buildWeaknesses(data), metrics: progress.metrics };
  }
  if (section === "study-plan") {
    const studyPlan = buildStudyPlan(data);
    return { ...base, section: "study plan analytics", items: studyPlan.nextRecommendations, metrics: { activePlan: Boolean(studyPlan.activePlan), planTasks: studyPlan.tasks.length, queueTasks: studyPlan.practiceQueue.length }, studyPlan };
  }
  if (section === "writing") {
    const writing = buildWriting(data);
    return { ...base, section: "Writing analytics", items: writing.submissions, metrics: writing.metrics };
  }
  if (section === "speaking") {
    const speaking = buildSpeaking(data);
    return { ...base, section: "Speaking analytics", items: speaking.submissions, metrics: speaking.metrics };
  }
  if (section === "vocabulary") {
    const vocabulary = buildVocabulary(data);
    return { ...base, section: "Vocabulary analytics", items: [...vocabulary.srsReviews, ...vocabulary.gameSessions], metrics: vocabulary.metrics, vocabulary };
  }
  if (section === "reading" || section === "listening") {
    const report = buildSkillReport(data, section);
    return { ...base, section: `${report.skill} analytics`, items: report.recentAttempts, metrics: report.metrics };
  }

  return { ...base, section: "student analytics", items: progress.recentAttempts, metrics: progress.metrics, skills: progress.skills };
}
