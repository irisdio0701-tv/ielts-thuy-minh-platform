import { getImportedQuestionBankItems, getSkillLabel, type QuestionSkill } from "@/modules/question-bank/ieltsQuestionBank";
import { canUseInMockTest, validateQuestionForLifecycle, type ContentLifecycleStatus } from "./contentLifecycle";

export type VerificationQueueFilters = {
  skill?: QuestionSkill | "all";
  status?: ContentLifecycleStatus | "all";
  issue?: string;
  query?: string;
  limit?: number;
};

export function getContentVerificationQueue(filters: VerificationQueueFilters = {}) {
  const skill = filters.skill ?? "all";
  const status = filters.status ?? "all";
  const issue = (filters.issue ?? "").toLowerCase();
  const query = (filters.query ?? "").toLowerCase();
  const limit = filters.limit ?? 120;

  const rows = getImportedQuestionBankItems().map((question) => {
    const validation = validateQuestionForLifecycle(question);
    return {
      id: question.id,
      skill: question.skill,
      skillLabel: getSkillLabel(question.skill),
      type: question.type,
      typeLabel: question.typeLabel,
      level: question.level,
      topic: question.topic,
      question: question.question,
      sourcePack: question.sourcePack,
      status: validation.status,
      canUseInMockTest: canUseInMockTest(question),
      blockingReasons: validation.blockingReasons,
      warnings: validation.warnings,
      qualityScore: validation.qualityScore,
      requiredFields: validation.requiredFields,
    };
  });

  const filtered = rows
    .filter((row) => skill === "all" || row.skill === skill)
    .filter((row) => status === "all" || row.status === status)
    .filter((row) => !issue || row.blockingReasons.some((reason) => reason.toLowerCase().includes(issue)))
    .filter((row) => {
      if (!query) return true;
      return [row.id, row.typeLabel, row.topic, row.question, row.sourcePack]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));
    });

  const bySkill = rows.reduce<Record<QuestionSkill, { total: number; usable: number; blocked: number }>>((acc, row) => {
    acc[row.skill] ??= { total: 0, usable: 0, blocked: 0 };
    acc[row.skill].total += 1;
    if (row.canUseInMockTest) acc[row.skill].usable += 1;
    if (row.status === "blocked") acc[row.skill].blocked += 1;
    return acc;
  }, {
    reading: { total: 0, usable: 0, blocked: 0 },
    listening: { total: 0, usable: 0, blocked: 0 },
    writing: { total: 0, usable: 0, blocked: 0 },
    speaking: { total: 0, usable: 0, blocked: 0 },
  });

  const byStatus = rows.reduce<Record<string, number>>((acc, row) => {
    acc[row.status] = (acc[row.status] || 0) + 1;
    return acc;
  }, {});

  const topIssues = rows
    .flatMap((row) => row.blockingReasons)
    .reduce<Record<string, number>>((acc, reason) => {
      acc[reason] = (acc[reason] || 0) + 1;
      return acc;
    }, {});

  return {
    total: rows.length,
    usableForMockTest: rows.filter((row) => row.canUseInMockTest).length,
    blocked: rows.filter((row) => row.status === "blocked").length,
    bySkill,
    byStatus,
    topIssues: Object.entries(topIssues)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([reason, count]) => ({ reason, count })),
    rows: filtered.slice(0, limit),
    filteredCount: filtered.length,
  };
}
