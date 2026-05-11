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

function parseObject(value: string | null | undefined): Record<string, unknown> {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function parseList(value: unknown): string[] {
  return Array.isArray(value) ? value.map(String) : [];
}

function toIso(value: Date | null | undefined) {
  return value ? value.toISOString() : null;
}

export async function getPersistedQuestionAuditStages() {
  const rows = await findManySafely<{
    stageNumber: number;
    title: string;
    category: string;
    status: string;
    metadataJson: string;
    updatedAt: Date;
  }>(
    prisma.questionAuditStage,
    { orderBy: { stageNumber: "asc" }, take: 100 },
    "QuestionAuditStage",
  );

  return rows.map((row) => {
    const metadata = parseObject(row.metadataJson);
    return {
      stageNumber: row.stageNumber,
      title: row.title,
      category: row.category,
      status: row.status,
      route: `/admin/question-audit/stages/${row.stageNumber}`,
      deliverables: parseList(metadata.deliverables),
      guardrail: typeof metadata.guardrail === "string" ? metadata.guardrail : "Persisted audit stage record.",
      updatedAt: toIso(row.updatedAt),
    };
  });
}

export async function getPersistedQuestionAuditIssues() {
  const rows = await findManySafely<{
    id: string;
    auditRunId: string;
    contentId: string;
    skill: string;
    questionId: string | null;
    fieldPath: string;
    issueType: string;
    severity: string;
    message: string;
    suggestedFix: string | null;
    status: string;
    createdAt: Date;
    resolvedAt: Date | null;
    metadataJson: string;
  }>(
    prisma.questionAuditIssue,
    { orderBy: [{ status: "asc" }, { severity: "asc" }, { createdAt: "desc" }], take: 200 },
    "QuestionAuditIssue",
  );

  return rows.map((row) => ({
    ...row,
    metadata: parseObject(row.metadataJson),
    createdAt: toIso(row.createdAt),
    resolvedAt: toIso(row.resolvedAt),
  }));
}

export async function getPersistedWordLevelAuditResults() {
  const rows = await findManySafely<{
    id: string;
    questionId: string;
    field: string;
    tokensJson: string;
    flaggedTokensJson: string;
    status: string;
    metadataJson: string;
    updatedAt: Date;
  }>(
    prisma.wordLevelAuditResult,
    { orderBy: { updatedAt: "desc" }, take: 100 },
    "WordLevelAuditResult",
  );

  return rows.map((row) => ({
    ...row,
    tokens: parseList(JSON.parse(row.tokensJson || "[]")),
    flaggedTokens: parseList(JSON.parse(row.flaggedTokensJson || "[]")),
    metadata: parseObject(row.metadataJson),
    updatedAt: toIso(row.updatedAt),
  }));
}

export async function getPersistedAnswerKeyConfidenceRecords() {
  const rows = await findManySafely<{
    id: string;
    questionId: string;
    skill: string;
    confidenceScore: number;
    evidenceScore: number;
    explanationScore: number;
    ambiguityRisk: string;
    publishReady: boolean;
    metadataJson: string;
    updatedAt: Date;
  }>(
    prisma.answerKeyConfidenceRecord,
    { orderBy: [{ publishReady: "asc" }, { confidenceScore: "asc" }, { updatedAt: "desc" }], take: 200 },
    "AnswerKeyConfidenceRecord",
  );

  return rows.map((row) => ({
    ...row,
    metadata: parseObject(row.metadataJson),
    updatedAt: toIso(row.updatedAt),
  }));
}
