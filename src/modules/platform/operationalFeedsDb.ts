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

function toIso(value: Date | string | null | undefined) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : value;
}

export async function getLearningLabActivities() {
  const rows = await findManySafely<{
    id: string;
    labType: string;
    title: string;
    status: string;
    skill: string | null;
    metadataJson: string;
    createdAt: Date;
    updatedAt: Date;
  }>(prisma.learningLabActivity, { orderBy: { updatedAt: "desc" }, take: 100 }, "LearningLabActivity");

  return rows.map((row) => ({
    ...row,
    metadata: parseObject(row.metadataJson),
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
  }));
}

export async function getPerformanceMetrics() {
  const rows = await findManySafely<{
    id: string;
    route: string;
    metricKey: string;
    metricValue: number;
    deviceType: string | null;
    metadataJson: string;
    createdAt: Date;
  }>(prisma.performanceMetric, { orderBy: { createdAt: "desc" }, take: 100 }, "PerformanceMetric");

  return rows.map((row) => ({
    ...row,
    metadata: parseObject(row.metadataJson),
    createdAt: toIso(row.createdAt),
  }));
}

export async function recordPerformanceMetric(input: {
  route: string;
  metricKey: string;
  metricValue: number;
  deviceType?: string | null;
  metadata?: Record<string, unknown>;
}) {
  try {
    if (!(await tableExists("PerformanceMetric"))) return { persisted: false, reason: "PerformanceMetric table does not exist." };
    const row = await prisma.performanceMetric.create({
      data: {
        route: input.route,
        metricKey: input.metricKey,
        metricValue: input.metricValue,
        deviceType: input.deviceType || null,
        metadataJson: JSON.stringify(input.metadata || {}),
      },
    });
    return { persisted: true, id: row.id, createdAt: row.createdAt.toISOString() };
  } catch (error) {
    return { persisted: false, reason: error instanceof Error ? error.message : "Performance metric persistence failed." };
  }
}
