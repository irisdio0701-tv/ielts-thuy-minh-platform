import { prisma } from "@/lib/prisma";
import { getServerUserId } from "@/lib/auth/serverRole";
import { generatePracticeQueue } from "@/modules/practice-queue/practiceQueueEngine";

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

async function countSafely(delegate: any, args: unknown, tableName: string) {
  try {
    if (!(await tableExists(tableName))) return 0;
    return await delegate.count(args as never);
  } catch {
    return 0;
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

const practiceSkills = [
  { key: "reading", label: "Reading", href: "/practice/reading" },
  { key: "listening", label: "Listening", href: "/practice/listening" },
  { key: "writing", label: "Writing", href: "/practice/writing" },
  { key: "speaking", label: "Speaking", href: "/practice/speaking" },
];

export async function getPracticeHubData() {
  const cards = await Promise.all(
    practiceSkills.map(async (skill) => {
      const [published, draft, pendingReview] = await Promise.all([
        countSafely(
          prisma.prodQuestionBankItem,
          { where: { skill: skill.key, publishStatus: "published" } },
          "ProdQuestionBankItem",
        ),
        countSafely(
          prisma.prodQuestionBankItem,
          { where: { skill: skill.key, publishStatus: "draft" } },
          "ProdQuestionBankItem",
        ),
        countSafely(
          prisma.prodQuestionBankItem,
          { where: { skill: skill.key, reviewStatus: { in: ["pending_review", "needs_review"] } } },
          "ProdQuestionBankItem",
        ),
      ]);
      return { ...skill, published, draft, pendingReview, ready: published > 0 };
    }),
  );

  return {
    source: "prod_question_bank_items",
    cards,
    publishedTotal: cards.reduce((sum, card) => sum + card.published, 0),
    emptyState:
      cards.every((card) => card.published === 0)
        ? "No published practice questions are available yet. Admins should publish reviewed content before student practice opens."
        : null,
  };
}

export async function getCurrentUserPracticeQueueData() {
  const userId = getServerUserId();
  const hub = await getPracticeHubData();
  if (!userId) {
    return {
      userId,
      hub,
      queue: null,
      recentAttempts: [],
      emptyState: "Sign in to generate a personalised practice queue from your attempt history.",
      source: "auth_required",
    };
  }

  const attempts = await findManySafely<{
    id: string;
    skill: string;
    mode: string;
    rawScore: number | null;
    maxScore: number | null;
    estimatedBand: number | null;
    submittedAt: Date | null;
    startedAt: Date;
  }>(
    prisma.studentAttempt,
    { where: { studentId: userId }, orderBy: { startedAt: "desc" }, take: 50 },
    "StudentAttempt",
  );

  const scored = attempts.filter((attempt) => typeof attempt.rawScore === "number" && typeof attempt.maxScore === "number" && attempt.maxScore > 0);
  const recentAccuracy =
    scored.length > 0
      ? scored.reduce((sum, attempt) => sum + (attempt.rawScore || 0) / (attempt.maxScore || 1), 0) / scored.length
      : null;

  const skillAccuracy = practiceSkills.map((skill) => {
    const skillAttempts = scored.filter((attempt) => attempt.skill.toLowerCase() === skill.key);
    const accuracy =
      skillAttempts.length > 0
        ? skillAttempts.reduce((sum, attempt) => sum + (attempt.rawScore || 0) / (attempt.maxScore || 1), 0) / skillAttempts.length
        : null;
    return { skill: skill.key, label: skill.label, accuracy, attempts: skillAttempts.length };
  });
  const weakest = skillAccuracy
    .filter((item) => typeof item.accuracy === "number")
    .sort((a, b) => (a.accuracy as number) - (b.accuracy as number))[0];
  const highestAvailability = [...hub.cards].sort((a, b) => b.published - a.published)[0];

  const weaknessTags = weakest
    ? [`${weakest.skill}_accuracy_priority`]
    : highestAvailability && highestAvailability.published > 0
      ? [`${highestAvailability.key}_baseline_diagnostic`]
      : [];

  const queue =
    weaknessTags.length > 0
      ? generatePracticeQueue({
          availabilityMinutes: 45,
          weaknessTags,
          recentAccuracy: recentAccuracy ?? 0.5,
          dueVocabCount: 0,
        })
      : null;

  return {
    userId,
    hub,
    queue,
    recentAccuracy,
    skillAccuracy,
    recentAttempts: attempts.map((attempt) => ({
      ...attempt,
      startedAt: attempt.startedAt.toISOString(),
      submittedAt: attempt.submittedAt ? attempt.submittedAt.toISOString() : null,
    })),
    emptyState:
      queue === null
        ? "No reviewed practice content is available yet, so a queue cannot be generated safely."
        : attempts.length === 0
          ? "This queue is based on published content availability because no attempt history exists yet."
          : null,
    source: attempts.length > 0 ? "student_attempt_history" : "published_content_availability",
  };
}
