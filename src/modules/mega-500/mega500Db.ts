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

function stringFromMetadata(metadata: Record<string, unknown>, key: string, fallback = "") {
  const value = metadata[key];
  return typeof value === "string" ? value : fallback;
}

export type Mega500Stage = {
  stage: number;
  domain: string;
  domain_index: number;
  title: string;
  priority: string;
  purpose: string;
  why_it_matters: string;
  deliverables: string[];
  codex_direction: string;
  acceptance_criteria: string[];
  status: string;
  updatedAt?: string;
};

export type Mega500Domain = {
  domainIndex: number;
  domain: string;
  stageStart: number;
  stageEnd: number;
  stageCount: number;
  p0: number;
  p1: number;
  p2: number;
  status: string;
  route: string;
};

export type Mega500Gate = {
  gate: string;
  status: string;
  detail: string;
  severity?: string;
  stopCondition?: boolean;
};

function mapStage(row: {
  stageNumber: number;
  domainIndex: number;
  domainName: string;
  title: string;
  priority: string;
  status: string;
  purpose: string | null;
  deliverablesJson: string;
  acceptanceCriteriaJson: string;
  metadataJson: string;
  updatedAt: Date;
}): Mega500Stage {
  const metadata = parseObject(row.metadataJson);
  return {
    stage: row.stageNumber,
    domain: row.domainName,
    domain_index: row.domainIndex,
    title: row.title,
    priority: row.priority,
    status: row.status,
    purpose: row.purpose || stringFromMetadata(metadata, "purpose", "No implementation note has been added yet."),
    why_it_matters: stringFromMetadata(metadata, "why_it_matters", "No evidence summary has been added yet."),
    deliverables: parseList(row.deliverablesJson),
    codex_direction: stringFromMetadata(metadata, "codex_direction", "Use this stage only after persisted implementation evidence is available."),
    acceptance_criteria: parseList(row.acceptanceCriteriaJson),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapGate(row: {
  gateKey: string;
  title: string;
  severity: string;
  status: string;
  stopCondition: boolean;
  metadataJson: string;
}): Mega500Gate {
  const metadata = parseObject(row.metadataJson);
  return {
    gate: row.title || row.gateKey,
    status: row.status,
    detail: stringFromMetadata(metadata, "detail", row.severity),
    severity: row.severity,
    stopCondition: row.stopCondition,
  };
}

export async function getPersistedMega500Stages(take = 500) {
  const rows = await findManySafely<{
    stageNumber: number;
    domainIndex: number;
    domainName: string;
    title: string;
    priority: string;
    status: string;
    purpose: string | null;
    deliverablesJson: string;
    acceptanceCriteriaJson: string;
    metadataJson: string;
    updatedAt: Date;
  }>(
    prisma.megaCompletionStage,
    { orderBy: { stageNumber: "asc" }, take },
    "MegaCompletionStage",
  );
  return rows.map(mapStage);
}

export async function getPersistedMega500Stage(stageNumber: number) {
  const row = await findFirstSafely<{
    stageNumber: number;
    domainIndex: number;
    domainName: string;
    title: string;
    priority: string;
    status: string;
    purpose: string | null;
    deliverablesJson: string;
    acceptanceCriteriaJson: string;
    metadataJson: string;
    updatedAt: Date;
  }>(
    prisma.megaCompletionStage,
    { where: { stageNumber } },
    "MegaCompletionStage",
  );
  return row ? mapStage(row) : null;
}

export async function getPersistedMega500Domains() {
  const [domainRows, stages] = await Promise.all([
    findManySafely<{
      domainIndex: number;
      name: string;
      stageStart: number;
      stageEnd: number;
      stageCount: number;
      status: string;
      priorityJson: string;
    }>(prisma.megaCompletionDomain, { orderBy: { domainIndex: "asc" } }, "MegaCompletionDomain"),
    getPersistedMega500Stages(500),
  ]);

  if (domainRows.length > 0) {
    return domainRows.map((domain) => {
      const priority = parseObject(domain.priorityJson);
      const domainStages = stages.filter((stage) => stage.domain_index === domain.domainIndex);
      const p0 = Number(priority.p0 ?? domainStages.filter((stage) => stage.priority === "P0").length);
      const p1 = Number(priority.p1 ?? domainStages.filter((stage) => stage.priority === "P1").length);
      const p2 = Number(priority.p2 ?? domainStages.filter((stage) => stage.priority === "P2").length);
      return {
        domainIndex: domain.domainIndex,
        domain: domain.name,
        stageStart: domain.stageStart,
        stageEnd: domain.stageEnd,
        stageCount: domain.stageCount,
        p0,
        p1,
        p2,
        status: domain.status,
        route: "/admin/mega-500/domain/" + domain.domainIndex,
      } satisfies Mega500Domain;
    });
  }

  const grouped = new Map<number, Mega500Stage[]>();
  stages.forEach((stage) => {
    grouped.set(stage.domain_index, [...(grouped.get(stage.domain_index) || []), stage]);
  });

  return Array.from(grouped.entries()).map(([domainIndex, domainStages]) => ({
    domainIndex,
    domain: domainStages[0]?.domain || "Unassigned domain",
    stageStart: Math.min(...domainStages.map((stage) => stage.stage)),
    stageEnd: Math.max(...domainStages.map((stage) => stage.stage)),
    stageCount: domainStages.length,
    p0: domainStages.filter((stage) => stage.priority === "P0").length,
    p1: domainStages.filter((stage) => stage.priority === "P1").length,
    p2: domainStages.filter((stage) => stage.priority === "P2").length,
    status: domainStages.some((stage) => stage.status === "ready_to_start") ? "ready_to_start" : "planned",
    route: "/admin/mega-500/domain/" + domainIndex,
  } satisfies Mega500Domain)).sort((a, b) => a.domainIndex - b.domainIndex);
}

export async function getPersistedMega500Domain(domainIndex: number) {
  const [domains, stages] = await Promise.all([getPersistedMega500Domains(), getPersistedMega500Stages(500)]);
  const domain = domains.find((item) => item.domainIndex === domainIndex);
  if (!domain) return null;
  return { ...domain, stages: stages.filter((stage) => stage.domain_index === domainIndex) };
}

export async function getPersistedMega500Gates() {
  const rows = await findManySafely<{
    gateKey: string;
    title: string;
    severity: string;
    status: string;
    stopCondition: boolean;
    metadataJson: string;
  }>(prisma.megaCompletionGate, { orderBy: [{ stopCondition: "desc" }, { severity: "asc" }, { title: "asc" }] }, "MegaCompletionGate");
  return rows.map(mapGate);
}

export async function getPersistedMega500Run() {
  return await findFirstSafely<{
    runKey: string;
    status: string;
    currentDomainIndex: number;
    currentStageStart: number;
    currentStageEnd: number;
    p0Open: number;
    p1Open: number;
    p2Open: number;
    metadataJson: string;
  }>(prisma.megaCompletionRun, { orderBy: { startedAt: "desc" } }, "MegaCompletionRun");
}

export async function getPersistedMega500Summary() {
  const [domains, stages, gates, run] = await Promise.all([
    getPersistedMega500Domains(),
    getPersistedMega500Stages(500),
    getPersistedMega500Gates(),
    getPersistedMega500Run(),
  ]);
  const p0 = stages.filter((stage) => stage.priority === "P0").length;
  const p1 = stages.filter((stage) => stage.priority === "P1").length;
  const p2 = stages.filter((stage) => stage.priority === "P2").length;
  const currentDomainIndex = run?.currentDomainIndex ?? domains.find((domain) => domain.status === "ready_to_start")?.domainIndex ?? domains[0]?.domainIndex ?? null;
  const currentRecommendedDomain = currentDomainIndex ? domains.find((domain) => domain.domainIndex === currentDomainIndex) ?? null : null;
  const stopConditions = gates.filter((gate) => gate.stopCondition).map((gate) => gate.gate);
  const ruleList = gates.filter((gate) => !gate.stopCondition).map((gate) => gate.detail || gate.gate);

  return {
    brand: "IELTS THÙY MINH",
    scoreLabel: "Estimated IELTS-style Band",
    stageStart: stages[0]?.stage ?? null,
    stageEnd: stages[stages.length - 1]?.stage ?? null,
    stageCount: stages.length,
    domainCount: domains.length,
    p0,
    p1,
    p2,
    currentRecommendedDomain,
    domains,
    stages,
    gates,
    ruleList,
    stopConditions,
    policy: {
      buildStrategy: run?.status || "database_backed_review_queue",
      currentRecommendedDomainIndex: currentDomainIndex,
      currentRecommendedStageStart: run?.currentStageStart ?? currentRecommendedDomain?.stageStart ?? null,
      currentRecommendedStageEnd: run?.currentStageEnd ?? currentRecommendedDomain?.stageEnd ?? null,
      gate: "Use persisted MegaCompletion records only. Do not treat roadmap seed data as production completion evidence.",
    },
    empty_state: stages.length === 0 && domains.length === 0 ? "No persisted Mega 500 completion records are available yet." : null,
  };
}

export async function getPersistedMega500PrioritySummary() {
  const stages = await getPersistedMega500Stages(500);
  return ["P0", "P1", "P2"].map((priority) => ({
    priority,
    count: stages.filter((stage) => stage.priority === priority).length,
    stages: stages.filter((stage) => stage.priority === priority).map((stage) => stage.stage),
  }));
}

export async function getPersistedNextMega500Domain() {
  const summary = await getPersistedMega500Summary();
  return summary.currentRecommendedDomain;
}
