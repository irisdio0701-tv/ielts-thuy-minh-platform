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

async function countSafely(delegate: any, args: unknown, tableName: string) {
  try {
    if (!(await tableExists(tableName))) return 0;
    return await delegate.count(args as never);
  } catch {
    return 0;
  }
}

function parseList(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export async function getReadingPassageAdminSummary() {
  const passages = await findManySafely<{
    id: string;
    title: string;
    passageText: string;
    module: string;
    section: string;
    wordCount: number;
    readabilityScore: number;
    topic: string | null;
    subtopic: string | null;
    targetBand: number | null;
    difficulty: string;
    sourceType: string;
    reviewStatus: string;
    createdBy: string | null;
    reviewedBy: string | null;
    version: number;
    linkedQuestionsJson: string;
    copyrightStatus: string;
    reviewerNotes: string | null;
    updatedAt: Date;
  }>(
    prisma.prodReadingPassage,
    { orderBy: { updatedAt: "desc" }, take: 25 },
    "ProdReadingPassage",
  );

  const passageIds = passages.map((passage) => passage.id);
  const [totalPassages, questionsWithoutPassages, passagesTooShort, passagesTooLong, unreviewedPassages, missingExplanations] = await Promise.all([
    countSafely(prisma.prodReadingPassage, {}, "ProdReadingPassage"),
    countSafely(
      prisma.prodQuestionBankItem,
      { where: { skill: { contains: "Reading" }, OR: [{ passageId: null }, { passageId: "" }] } },
      "ProdQuestionBankItem",
    ),
    countSafely(prisma.prodReadingPassage, { where: { wordCount: { lt: 180 } } }, "ProdReadingPassage"),
    countSafely(prisma.prodReadingPassage, { where: { wordCount: { gt: 1200 } } }, "ProdReadingPassage"),
    countSafely(prisma.prodReadingPassage, { where: { reviewStatus: { notIn: ["approved", "published"] } } }, "ProdReadingPassage"),
    countSafely(
      prisma.prodQuestionBankItem,
      { where: { skill: { contains: "Reading" }, OR: [{ explanation: null }, { explanation: "" }] } },
      "ProdQuestionBankItem",
    ),
  ]);

  const [linkedQuestionCounts, evidenceCounts] = await Promise.all([
    Promise.all(
      passageIds.map((passageId) =>
        countSafely(prisma.prodQuestionBankItem, { where: { passageId } }, "ProdQuestionBankItem"),
      ),
    ),
    Promise.all(
      passageIds.map((passageId) =>
        countSafely(prisma.prodReadingEvidenceMap, { where: { passageId } }, "ProdReadingEvidenceMap"),
      ),
    ),
  ]);

  const enrichedPassages = passages.map((passage, index) => ({
    ...passage,
    linkedQuestions: parseList(passage.linkedQuestionsJson),
    linkedQuestionCount: linkedQuestionCounts[index] ?? 0,
    evidenceCount: evidenceCounts[index] ?? 0,
    updatedAt: passage.updatedAt.toISOString(),
  }));

  const passagesWithoutQuestions = enrichedPassages.filter((passage) => passage.linkedQuestionCount === 0 && passage.linkedQuestions.length === 0).length;

  return {
    passages: enrichedPassages,
    report: {
      total_passages: totalPassages,
      passages_without_questions: passagesWithoutQuestions,
      questions_without_passages: questionsWithoutPassages,
      passages_too_short: passagesTooShort,
      passages_too_long: passagesTooLong,
      missing_explanations: missingExplanations,
      unreviewed_passages: unreviewedPassages,
      low_readability_quality: enrichedPassages.filter((passage) => passage.readabilityScore < 35).length,
      repeated_ai_like_wording: "review_required",
      source: "production_reading_passage_store",
    },
  };
}
