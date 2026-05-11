import { prisma } from "@/lib/prisma";
import { vocabGames } from "@/modules/vocab/vocabGames";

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

export async function getVocabularyAcademyData() {
  const [persistedWords, publishedWords, draftWords, dueReviews, masteredReviews, gameSessions, vocabularyQuestionItems] = await Promise.all([
    countSafely(prisma.vocabEntry, {}, "VocabEntry"),
    countSafely(prisma.vocabEntry, { where: { publicationStatus: { in: ["approved", "published"] } } }, "VocabEntry"),
    countSafely(prisma.vocabEntry, { where: { publicationStatus: { notIn: ["approved", "published", "archived", "rejected"] } } }, "VocabEntry"),
    countSafely(prisma.vocabSrsReview, { where: { dueAt: { lte: new Date() } } }, "VocabSrsReview"),
    countSafely(prisma.vocabSrsReview, { where: { stage: "mastered" } }, "VocabSrsReview"),
    countSafely(prisma.vocabGameSession, {}, "VocabGameSession"),
    countSafely(
      prisma.prodQuestionBankItem,
      { where: { skill: { in: ["vocab", "vocabulary", "Vocabulary"] } } },
      "ProdQuestionBankItem",
    ),
  ]);

  const recentWords = await findManySafely<{
    id: string;
    term: string;
    partOfSpeech: string;
    topic: string | null;
    ieltsBandRange: string | null;
    publicationStatus: string;
  }>(
    prisma.vocabEntry,
    { orderBy: { id: "desc" }, take: 12 },
    "VocabEntry",
  );

  return {
    source: "vocab_entries_srs_reviews_game_sessions",
    metrics: {
      persistedWords,
      publishedWords,
      draftWords,
      dueReviews,
      masteredReviews,
      gameSessions,
      vocabularyQuestionItems,
      gameTemplates: vocabGames.length,
    },
    games: vocabGames,
    recentWords,
    emptyState:
      persistedWords === 0
        ? "No reviewed vocabulary entries are persisted yet. Import or create vocabulary records before opening production vocabulary practice."
        : null,
  };
}
