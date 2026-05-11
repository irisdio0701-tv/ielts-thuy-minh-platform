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

async function findFirstSafely<T>(delegate: any, args: unknown, tableName: string): Promise<T | null> {
  try {
    if (!(await tableExists(tableName))) return null;
    return await delegate.findFirst(args as never);
  } catch {
    return null;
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

export type AdvancedStageRecord = {
  stage: number;
  title: string;
  priority: string;
  status: string;
  risk: string;
  category: string;
  route: string;
  modules: string[];
  guardrail: string;
};

export type AdvancedFeatureFlagRecord = {
  key: string;
  stage: number;
  enabled: boolean;
  note: string;
};

function mapStage(row: {
  stageNumber: number;
  title: string;
  priority: string;
  status: string;
  riskLevel: string;
  category: string;
  route: string;
  modulesJson: string;
  guardrail: string;
}): AdvancedStageRecord {
  return {
    stage: row.stageNumber,
    title: row.title,
    priority: row.priority,
    status: row.status,
    risk: row.riskLevel,
    category: row.category,
    route: row.route,
    modules: parseList(row.modulesJson),
    guardrail: row.guardrail,
  };
}

export async function getPersistedAdvancedStages() {
  const rows = await findManySafely<{
    stageNumber: number;
    title: string;
    priority: string;
    status: string;
    riskLevel: string;
    category: string;
    route: string;
    modulesJson: string;
    guardrail: string;
  }>(prisma.advancedExpansionStage, { orderBy: { stageNumber: "asc" }, take: 100 }, "AdvancedExpansionStage");
  return rows.map(mapStage);
}

export async function getPersistedAdvancedFeatureFlags() {
  const rows = await findManySafely<{
    flagKey: string;
    stageNumber: number;
    enabled: boolean;
    note: string | null;
  }>(prisma.advancedFeatureFlag, { orderBy: { stageNumber: "asc" }, take: 100 }, "AdvancedFeatureFlag");
  return rows.map((row) => ({ key: row.flagKey, stage: row.stageNumber, enabled: row.enabled, note: row.note || "No note recorded." }));
}

export async function getPersistedAdvancedStageCounts() {
  const stages = await getPersistedAdvancedStages();
  return {
    total: stages.length,
    ready_scaffold: stages.filter((stage) => stage.status.includes("ready") || stage.status.includes("implemented")).length,
    critical: stages.filter((stage) => stage.risk.includes("critical") || stage.risk.includes("high")).length,
    blocked: stages.filter((stage) => stage.status.includes("blocked")).length,
    empty_state: stages.length === 0 ? "No persisted advanced expansion stages are available yet." : null,
  };
}

export async function canEnablePersistedAdvancedStage(stageNumber: number) {
  const [stage, flags] = await Promise.all([
    findFirstSafely<{
      stageNumber: number;
      title: string;
      priority: string;
      status: string;
      riskLevel: string;
      category: string;
      route: string;
      modulesJson: string;
      guardrail: string;
    }>(prisma.advancedExpansionStage, { where: { stageNumber } }, "AdvancedExpansionStage"),
    getPersistedAdvancedFeatureFlags(),
  ]);
  if (!stage) return { allowed: false, reason: "stage_not_found" };
  const mapped = mapStage(stage);
  const flag = flags.find((item) => item.stage === stageNumber);
  if (mapped.risk.includes("critical") || mapped.status.includes("blocked")) return { allowed: false, reason: "critical_or_blocked_stage" };
  if (flag && !flag.enabled) return { allowed: false, reason: "feature_flag_disabled" };
  if (!mapped.status.includes("ready") && !mapped.status.includes("implemented")) return { allowed: false, reason: "stage_not_ready" };
  return { allowed: true, reason: "ready_after_QA" };
}
