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

function average(values: Array<number | null>) {
  const clean = values.filter((value): value is number => typeof value === "number");
  if (!clean.length) return null;
  return Math.round((clean.reduce((sum, value) => sum + value, 0) / clean.length) * 10) / 10;
}

export async function getGrammarAcademyData() {
  const [writingWithGrammar, speakingWithGrammar, writingReviewPending, speakingReviewPending, grammarPracticeItems] = await Promise.all([
    countSafely(prisma.prodWritingSubmission, { where: { grammarScore: { not: null } } }, "ProdWritingSubmission"),
    countSafely(prisma.prodSpeakingSubmission, { where: { grammarScore: { not: null } } }, "ProdSpeakingSubmission"),
    countSafely(prisma.writingTeacherReview, { where: { reviewStatus: { contains: "pending" } } }, "WritingTeacherReview"),
    countSafely(prisma.speakingTeacherReview, { where: { reviewStatus: { contains: "pending" } } }, "SpeakingTeacherReview"),
    countSafely(
      prisma.prodQuestionBankItem,
      { where: { OR: [{ questionType: { contains: "grammar" } }, { prompt: { contains: "grammar" } }] } },
      "ProdQuestionBankItem",
    ),
  ]);

  const recentWriting = await findManySafely<{ id: string; taskId: string; grammarScore: number | null; wordCount: number; teacherReviewStatus: string; submittedAt: Date }>(
    prisma.prodWritingSubmission,
    { orderBy: { submittedAt: "desc" }, take: 8 },
    "ProdWritingSubmission",
  );
  const recentSpeaking = await findManySafely<{ id: string; questionId: string; grammarScore: number | null; duration: number; reviewStatus: string; createdAt: Date }>(
    prisma.prodSpeakingSubmission,
    { orderBy: { createdAt: "desc" }, take: 8 },
    "ProdSpeakingSubmission",
  );

  return {
    source: "writing_speaking_grammar_scores_and_review_queue",
    metrics: {
      writingWithGrammar,
      speakingWithGrammar,
      writingReviewPending,
      speakingReviewPending,
      grammarPracticeItems,
      averageWritingGrammar: average(recentWriting.map((item) => item.grammarScore)),
      averageSpeakingGrammar: average(recentSpeaking.map((item) => item.grammarScore)),
    },
    focusAreas: [
      "Articles, plurals, and subject-verb agreement",
      "Sentence control and clause linking",
      "Complex sentence accuracy",
      "Punctuation for clear meaning",
      "Grammar accuracy under timed Speaking and Writing conditions",
    ],
    recentWriting: recentWriting.map((item) => ({ ...item, submittedAt: item.submittedAt.toISOString() })),
    recentSpeaking: recentSpeaking.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() })),
  };
}
