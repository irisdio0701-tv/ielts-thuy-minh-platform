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

function parseObject(value: string | null | undefined): Record<string, unknown> {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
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

function listFromMetadata(metadata: Record<string, unknown>, key: string) {
  const value = metadata[key];
  return Array.isArray(value) ? value.map(String) : [];
}

function mapRecord(row: {
  stageNumber: number;
  domain: string;
  priority: string;
  title: string;
  auditStatus: string;
  completionPercent: number;
  evidenceJson: string;
  testsJson: string;
  blockers: string | null;
  riskLevel: string;
  nextAction: string;
  auditNotes: string | null;
  metadataJson: string;
  updatedAt: Date;
}) {
  const metadata = parseObject(row.metadataJson);
  return {
    stage: row.stageNumber,
    stageNumber: row.stageNumber,
    domain: row.domain,
    priority: row.priority,
    title: row.title,
    audit_status: row.auditStatus,
    auditStatus: row.auditStatus,
    completion_percent: row.completionPercent,
    completionPercent: row.completionPercent,
    evidence_files_or_routes: parseList(row.evidenceJson),
    evidence: parseList(row.evidenceJson),
    tests: parseList(row.testsJson),
    blockers: row.blockers,
    risk_level: row.riskLevel,
    riskLevel: row.riskLevel,
    next_action: row.nextAction,
    nextAction: row.nextAction,
    auditNotes: row.auditNotes,
    expected_deliverables: listFromMetadata(metadata, "expected_deliverables"),
    acceptance_criteria: listFromMetadata(metadata, "acceptance_criteria"),
    metadata,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function getPersistedRemaining280Records(take = 280) {
  const rows = await findManySafely<{
    stageNumber: number;
    domain: string;
    priority: string;
    title: string;
    auditStatus: string;
    completionPercent: number;
    evidenceJson: string;
    testsJson: string;
    blockers: string | null;
    riskLevel: string;
    nextAction: string;
    auditNotes: string | null;
    metadataJson: string;
    updatedAt: Date;
  }>(
    prisma.remainingStageAuditRecord,
    { orderBy: { stageNumber: "asc" }, take },
    "RemainingStageAuditRecord",
  );
  return rows.map(mapRecord);
}

export async function getPersistedRemaining280Stage(stageNumber: number) {
  const row = await findFirstSafely<{
    stageNumber: number;
    domain: string;
    priority: string;
    title: string;
    auditStatus: string;
    completionPercent: number;
    evidenceJson: string;
    testsJson: string;
    blockers: string | null;
    riskLevel: string;
    nextAction: string;
    auditNotes: string | null;
    metadataJson: string;
    updatedAt: Date;
  }>(
    prisma.remainingStageAuditRecord,
    { where: { stageNumber } },
    "RemainingStageAuditRecord",
  );
  return row ? mapRecord(row) : null;
}

export async function getPersistedRemaining280Summary() {
  const records = await getPersistedRemaining280Records(280);
  const summary = records.reduce<Record<string, number>>((acc, record) => {
    acc[record.audit_status] = (acc[record.audit_status] || 0) + 1;
    return acc;
  }, { passed: 0, needs_review: 0, partial: 0, blocked: 0, not_started: 0 });

  const top_blockers = records
    .filter((record) => record.blockers)
    .slice(0, 8)
    .map((record) => `Stage ${record.stage}: ${record.blockers}`);

  const highest_priority_next_actions = records
    .filter((record) => record.priority === "P0" || record.priority === "P1")
    .slice(0, 12)
    .map((record) => ({ stage: record.stage, title: record.title, next_action: record.next_action, priority: record.priority }));

  return {
    summary,
    records,
    top_blockers,
    highest_priority_next_actions,
    source: "production_remaining_stage_audit_store",
    empty_state: records.length === 0 ? "No persisted remaining-stage audit records are available yet." : null,
  };
}

export async function getPersistedRemaining280Report() {
  const summary = await getPersistedRemaining280Summary();
  const by_priority = summary.records.reduce<Record<string, number>>((acc, record) => {
    acc[record.priority] = (acc[record.priority] || 0) + 1;
    return acc;
  }, {});

  return {
    ...summary,
    by_priority,
    generated_from: "database",
    output_files: [],
  };
}
