import { getServerUserId } from "@/lib/auth/serverRole";
import { prisma } from "@/lib/prisma";
import { validateMockTestForPublish } from "./mockTestPublishValidator";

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

function toIso(value: Date | string | null | undefined) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : value;
}

export async function getPublishedMockTestHub() {
  const userId = getServerUserId();
  const tests = await findManySafely<{
    id: string;
    title: string;
    testType: string;
    status: string;
    createdBy: string | null;
    publishedAt: Date | null;
    metadataJson: string;
    updatedAt: Date;
  }>(
    prisma.prodMockTest,
    { where: { status: "published" }, orderBy: [{ publishedAt: "desc" }, { updatedAt: "desc" }], take: 20 },
    "ProdMockTest",
  );
  const testIds = tests.map((test) => test.id);

  const [sections, questions, sessions] = await Promise.all([
    testIds.length
      ? findManySafely<{
          id: string;
          mockTestId: string;
          skill: string;
          title: string;
          timeLimitMinutes: number;
          sortOrder: number;
          settingsJson: string;
        }>(
          prisma.prodMockTestSection,
          { where: { mockTestId: { in: testIds } }, orderBy: [{ mockTestId: "asc" }, { sortOrder: "asc" }] },
          "ProdMockTestSection",
        )
      : Promise.resolve([]),
    testIds.length
      ? findManySafely<{ mockTestId: string; sectionId: string; questionId: string; sortOrder: number }>(
          prisma.prodMockTestQuestion,
          { where: { mockTestId: { in: testIds } }, orderBy: [{ mockTestId: "asc" }, { sortOrder: "asc" }] },
          "ProdMockTestQuestion",
        )
      : Promise.resolve([]),
    userId
      ? findManySafely<{
          id: string;
          mockTestId: string;
          status: string;
          currentSection: string | null;
          timeRemaining: number | null;
          scoreReportId: string | null;
          startedAt: Date;
          submittedAt: Date | null;
          updatedAt: Date;
        }>(
          prisma.prodTestSession,
          { where: { studentId: userId }, orderBy: { updatedAt: "desc" }, take: 20 },
          "ProdTestSession",
        )
      : Promise.resolve([]),
  ]);
  const readinessEntries = await Promise.all(tests.map(async (test) => [test.id, await validateMockTestForPublish(test.id)] as const));
  const readinessByTestId = new Map(readinessEntries);
  const learnerReadyTests = tests.filter((test) => readinessByTestId.get(test.id)?.canPublish === true);

  return {
    tests: learnerReadyTests.map((test) => ({
      ...test,
      publishedAt: toIso(test.publishedAt),
      updatedAt: toIso(test.updatedAt),
      metadata: parseObject(test.metadataJson),
      readiness: readinessByTestId.get(test.id),
      sections: sections
        .filter((section) => section.mockTestId === test.id)
        .map((section) => ({
          ...section,
          settings: parseObject(section.settingsJson),
          questionCount: questions.filter((question) => question.sectionId === section.id).length,
        })),
      totalQuestions: questions.filter((question) => question.mockTestId === test.id).length,
    })),
    sessions: sessions.map((session) => ({
      ...session,
      startedAt: toIso(session.startedAt),
      submittedAt: toIso(session.submittedAt),
      updatedAt: toIso(session.updatedAt),
    })),
    empty_state: learnerReadyTests.length === 0 ? "No learner-ready full mock tests are available yet." : null,
    source: "production_mock_test_store",
  };
}
