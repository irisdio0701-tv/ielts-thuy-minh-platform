import { prisma } from "@/lib/prisma";
import { getServerRole, getServerUserId } from "@/lib/auth/serverRole";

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

async function createSafely<T>(delegate: any, args: unknown, tableName: string): Promise<T | null> {
  try {
    if (!(await tableExists(tableName))) return null;
    return await delegate.create(args as never);
  } catch {
    return null;
  }
}

async function updateManySafely<T>(delegate: any, args: unknown, tableName: string): Promise<T | null> {
  try {
    if (!(await tableExists(tableName))) return null;
    return await delegate.updateMany(args as never);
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

function toIso(value: Date | string | null | undefined) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : value;
}

export async function getMlopsDatasets() {
  const rows = await findManySafely<{
    datasetId: string;
    name: string;
    version: string;
    source: string;
    labelType: string;
    recordCount: number;
    exportPath: string | null;
    anonymised: boolean;
    status: string;
    metadataJson: string;
    updatedAt: Date;
  }>(prisma.mlopsDatasetRegistry, { orderBy: { updatedAt: "desc" }, take: 100 }, "MlopsDatasetRegistry");

  return rows.map((row) => ({ ...row, metadata: parseObject(row.metadataJson), updatedAt: toIso(row.updatedAt) }));
}

export async function getEnterpriseOperationsSummary() {
  const [
    systemHealthEvents,
    consentRecords,
    integrationKeys,
    complianceLogs,
    communicationLogs,
    contentFlags,
  ] = await Promise.all([
    findManySafely<{
      id: string;
      service: string;
      status: string;
      environment: string;
      metadataJson: string;
      createdAt: Date;
    }>(prisma.systemHealthEvent, { orderBy: { createdAt: "desc" }, take: 50 }, "SystemHealthEvent"),
    findManySafely<{
      id: string;
      studentId: string;
      consentKey: string;
      consentValue: boolean;
      source: string;
      metadataJson: string;
      createdAt: Date;
    }>(prisma.privacyConsentRecord, { orderBy: { createdAt: "desc" }, take: 200 }, "PrivacyConsentRecord"),
    findManySafely<{
      partnerName: string;
      status: string;
      scopesJson: string;
      metadataJson: string;
      updatedAt: Date;
    }>(prisma.externalIntegrationKey, { orderBy: { updatedAt: "desc" }, take: 50 }, "ExternalIntegrationKey"),
    findManySafely<{
      entityType: string;
      entityId: string;
      action: string;
      actorId: string | null;
      metadataJson: string;
      createdAt: Date;
    }>(prisma.complianceAuditLog, { orderBy: { createdAt: "desc" }, take: 100 }, "ComplianceAuditLog"),
    findManySafely<{
      userId: string;
      channel: string;
      action: string;
      status: string;
      metadataJson: string;
      createdAt: Date;
    }>(prisma.communicationAuditLog, { orderBy: { createdAt: "desc" }, take: 100 }, "CommunicationAuditLog"),
    findManySafely<{
      id: string;
      contentId: string;
      reason: string;
      priority: string;
      status: string;
      metadataJson: string;
      createdAt: Date;
    }>(prisma.contentQaFlag, { orderBy: { createdAt: "desc" }, take: 100 }, "ContentQaFlag"),
  ]);

  const activeIntegrations = integrationKeys.filter((item) => item.status === "active").length;
  const unresolvedFlags = contentFlags.filter((flag) => !["closed", "resolved", "archived"].includes(flag.status)).length;

  return {
    source: "production_database",
    integrityFlags: contentFlags.map((flag) => ({
      ...flag,
      metadata: parseObject(flag.metadataJson),
      createdAt: toIso(flag.createdAt),
    })),
    warehouseFacts: [
      { label: "Recent system health events", value: systemHealthEvents.length },
      { label: "Consent records", value: consentRecords.length },
      { label: "External integration keys", value: integrationKeys.length },
      { label: "Compliance audit records", value: complianceLogs.length },
      { label: "Communication audit records", value: communicationLogs.length },
      { label: "Unresolved content QA flags", value: unresolvedFlags },
    ],
    consentCenter: {
      totalRecords: consentRecords.length,
      enabledRecords: consentRecords.filter((record) => record.consentValue).length,
      recent: consentRecords.slice(0, 20).map((record) => ({
        ...record,
        metadata: parseObject(record.metadataJson),
        createdAt: toIso(record.createdAt),
      })),
    },
    integrations: integrationKeys.map((item) => ({
      ...item,
      scopes: (() => {
        try {
          const parsed = JSON.parse(item.scopesJson);
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return [];
        }
      })(),
      metadata: parseObject(item.metadataJson),
      updatedAt: toIso(item.updatedAt),
    })),
    localisation: {
      supportedLocales: ["en"],
      translationQaRequired: false,
      note: "Production-facing UI audit currently requires English-only copy.",
    },
    governance: {
      slo: systemHealthEvents.length > 0 ? "evidence_available" : "awaiting_live_slo_events",
      auditReadiness: complianceLogs.length > 0 ? "audit_logs_available" : "needs_live_governance_records",
      activeIntegrations,
      recentSystemHealthEvents: systemHealthEvents.map((event) => ({
        ...event,
        metadata: parseObject(event.metadataJson),
        createdAt: toIso(event.createdAt),
      })),
      recentComplianceLogs: complianceLogs.map((log) => ({
        ...log,
        metadata: parseObject(log.metadataJson),
        createdAt: toIso(log.createdAt),
      })),
      recentCommunicationLogs: communicationLogs.map((log) => ({
        ...log,
        metadata: parseObject(log.metadataJson),
        createdAt: toIso(log.createdAt),
      })),
    },
  };
}

export async function getMlopsEngineVersions() {
  const rows = await findManySafely<{
    engineName: string;
    engineVersion: string;
    modelName: string;
    promptVersion: string | null;
    rubricVersion: string | null;
    active: boolean;
    releaseNotes: string | null;
    metricsJson: string;
    rollbackTo: string | null;
    updatedAt: Date;
  }>(
    prisma.mlopsEngineVersion,
    { orderBy: [{ active: "desc" }, { updatedAt: "desc" }], take: 100 },
    "MlopsEngineVersion",
  );

  return rows.map((row) => ({ ...row, metrics: parseObject(row.metricsJson), updatedAt: toIso(row.updatedAt) }));
}

export async function getMlopsEvaluationRuns() {
  const rows = await findManySafely<{
    id: string;
    engineName: string;
    engineVersion: string;
    datasetId: string;
    status: string;
    metricsJson: string;
    startedAt: Date;
    completedAt: Date | null;
  }>(prisma.mlopsEvaluationRun, { orderBy: { startedAt: "desc" }, take: 100 }, "MlopsEvaluationRun");

  return rows.map((row) => ({
    ...row,
    metrics: parseObject(row.metricsJson),
    startedAt: toIso(row.startedAt),
    completedAt: toIso(row.completedAt),
  }));
}

export async function getBugTriageTickets() {
  const rows = await findManySafely<{
    id: string;
    title: string;
    severity: string;
    status: string;
    owner: string | null;
    source: string | null;
    metadataJson: string;
    createdAt: Date;
    updatedAt: Date;
  }>(prisma.bugTriageTicket, { orderBy: [{ severity: "asc" }, { updatedAt: "desc" }], take: 100 }, "BugTriageTicket");

  return rows.map((row) => ({
    ...row,
    metadata: parseObject(row.metadataJson),
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
  }));
}

export async function createBugTriageTicket(input: {
  title: string;
  severity: string;
  status?: string;
  owner?: string;
  source?: string;
}) {
  return createSafely(
    prisma.bugTriageTicket,
    {
      data: {
        title: input.title,
        severity: input.severity,
        status: input.status || "open",
        owner: input.owner || null,
        source: input.source || "admin_api",
        metadataJson: JSON.stringify({ createdFrom: "admin_qa_api" }),
      },
    },
    "BugTriageTicket",
  );
}

export async function getQaExecutionSummary() {
  const [qaSuites, uatScripts, bugs] = await Promise.all([
    findManySafely<{
      suiteKey: string;
      area: string;
      status: string;
      command: string | null;
      riskLevel: string;
      metadataJson: string;
      updatedAt: Date;
    }>(prisma.qaTestSuite, { orderBy: { updatedAt: "desc" }, take: 100 }, "QaTestSuite"),
    findManySafely<{
      scriptKey: string;
      title: string;
      owner: string | null;
      status: string;
      filePath: string | null;
      metadataJson: string;
      updatedAt: Date;
    }>(prisma.uatScript, { orderBy: { updatedAt: "desc" }, take: 100 }, "UatScript"),
    getBugTriageTickets(),
  ]);

  return {
    qaSuites: qaSuites.map((suite) => ({ ...suite, metadata: parseObject(suite.metadataJson), updatedAt: toIso(suite.updatedAt) })),
    uatScripts: uatScripts.map((script) => ({ ...script, metadata: parseObject(script.metadataJson), updatedAt: toIso(script.updatedAt) })),
    bugTriageSeverities: bugs,
  };
}

export async function getContentQaReviews() {
  const rows = await findManySafely<{
    id: string;
    contentId: string;
    skill: string;
    lifecycleStatus: string;
    reviewerId: string | null;
    complianceStatus: string;
    qualityScore: number;
    metadataJson: string;
    updatedAt: Date;
  }>(prisma.contentQaReview, { orderBy: { updatedAt: "desc" }, take: 50 }, "ContentQaReview");

  return rows.map((row) => ({ ...row, metadata: parseObject(row.metadataJson), updatedAt: toIso(row.updatedAt) }));
}

export async function getContentQaFlags() {
  const rows = await findManySafely<{
    id: string;
    contentId: string;
    reason: string;
    priority: string;
    status: string;
    createdBy: string | null;
    metadataJson: string;
    createdAt: Date;
    updatedAt: Date;
  }>(prisma.contentQaFlag, { orderBy: [{ priority: "asc" }, { updatedAt: "desc" }], take: 100 }, "ContentQaFlag");

  return rows.map((row) => ({
    ...row,
    metadata: parseObject(row.metadataJson),
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
  }));
}

export async function createContentQaReport(input: {
  title: string;
  contentId: string;
  skill?: string;
  priority?: string;
  notes?: string;
  actorId?: string;
}) {
  const flag = await createSafely<{
    id: string;
    contentId: string;
    reason: string;
    priority: string;
    status: string;
    createdBy: string | null;
    metadataJson: string;
    createdAt: Date;
    updatedAt: Date;
  }>(
    prisma.contentQaFlag,
    {
      data: {
        contentId: input.contentId,
        reason: input.title,
        priority: input.priority || "medium",
        status: "open",
        createdBy: input.actorId || null,
        metadataJson: JSON.stringify({ notes: input.notes || null, source: "content_qa_report_api" }),
      },
    },
    "ContentQaFlag",
  );
  if (!flag) return null;

  const review = await createSafely(
    prisma.contentQaReview,
    {
      data: {
        contentId: input.contentId,
        skill: input.skill || "unknown",
        lifecycleStatus: "needs_review",
        reviewerId: input.actorId || null,
        complianceStatus: "pending",
        qualityScore: 0,
        metadataJson: JSON.stringify({ linkedFlagId: flag.id, reportTitle: input.title, notes: input.notes || null }),
      },
    },
    "ContentQaReview",
  );

  return {
    ...flag,
    metadata: parseObject(flag.metadataJson),
    createdAt: toIso(flag.createdAt),
    updatedAt: toIso(flag.updatedAt),
    review,
  };
}

export async function getPlatformFeatureFlags() {
  const rows = await findManySafely<{
    flagKey: string;
    enabled: boolean;
    owner: string | null;
    note: string | null;
    metadataJson: string;
    updatedAt: Date;
  }>(
    prisma.platformFeatureFlag,
    { orderBy: [{ enabled: "desc" }, { updatedAt: "desc" }], take: 100 },
    "PlatformFeatureFlag",
  );

  return rows.map((row) => ({
    ...row,
    metadata: parseObject(row.metadataJson),
    updatedAt: toIso(row.updatedAt),
  }));
}

export async function getDeploymentLaunchChecklist() {
  const rows = await findManySafely<{
    stage: number;
    itemKey: string;
    label: string;
    status: string;
    owner: string | null;
    metadataJson: string;
    updatedAt: Date;
  }>(
    prisma.deploymentChecklistItem,
    { orderBy: [{ stage: "asc" }, { itemKey: "asc" }], take: 200 },
    "DeploymentChecklistItem",
  );

  return rows.map((row) => ({
    ...row,
    metadata: parseObject(row.metadataJson),
    updatedAt: toIso(row.updatedAt),
  }));
}

export async function getNotificationMessagesForCurrentUser() {
  const userId = getServerUserId();
  if (!userId) return [];

  const rows = await findManySafely<{
    id: string;
    type: string;
    channel: string;
    title: string;
    body: string;
    actionHref: string | null;
    readAt: Date | null;
    metadataJson: string;
    createdAt: Date;
  }>(prisma.notificationMessage, { where: { userId }, orderBy: { createdAt: "desc" }, take: 50 }, "NotificationMessage");

  return rows.map((row) => ({
    ...row,
    unread: !row.readAt,
    metadata: parseObject(row.metadataJson),
    readAt: toIso(row.readAt),
    createdAt: toIso(row.createdAt),
  }));
}

export async function markCurrentUserNotificationRead(notificationId: string) {
  const userId = getServerUserId();
  if (!userId) return null;

  return updateManySafely<{ count: number }>(
    prisma.notificationMessage,
    { where: { id: notificationId, userId }, data: { readAt: new Date() } },
    "NotificationMessage",
  );
}

export async function getSupportTicketsForCurrentScope() {
  const userId = getServerUserId();
  const role = getServerRole();
  if (!userId) return [];

  const where = role === "admin" || role === "super_admin" ? {} : { studentId: userId };
  const rows = await findManySafely<{
    id: string;
    studentId: string;
    category: string;
    subject: string;
    status: string;
    priority: string;
    assignedTo: string | null;
    metadataJson: string;
    createdAt: Date;
    updatedAt: Date;
  }>(prisma.supportTicket, { where, orderBy: { updatedAt: "desc" }, take: 100 }, "SupportTicket");

  return rows.map((row) => ({
    ...row,
    metadata: parseObject(row.metadataJson),
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
  }));
}

export async function createSupportTicketForCurrentUser(input: {
  subject: string;
  message: string;
  category?: string;
  priority?: string;
}) {
  const userId = getServerUserId();
  const role = getServerRole();
  if (!userId) return null;

  try {
    if (!(await tableExists("SupportTicket")) || !(await tableExists("SupportTicketMessage"))) return null;
    return await prisma.$transaction(async (tx) => {
      const ticket = await tx.supportTicket.create({
        data: {
          studentId: userId,
          category: input.category || "general",
          subject: input.subject,
          status: "open",
          priority: input.priority || "normal",
          metadataJson: JSON.stringify({ createdFrom: "support_api" }),
        },
      });
      await tx.supportTicketMessage.create({
        data: {
          ticketId: ticket.id,
          senderId: userId,
          senderRole: role,
          body: input.message,
          internalOnly: false,
          metadataJson: JSON.stringify({ source: "support_form" }),
        },
      });
      return ticket;
    });
  } catch {
    return null;
  }
}

export async function getStudentCrmOverview(studentId: string) {
  const [notes, tickets] = await Promise.all([
    findManySafely<{
      id: string;
      authorId: string;
      visibility: string;
      note: string;
      aiVisible: boolean;
      metadataJson: string;
      createdAt: Date;
    }>(prisma.studentCrmNote, { where: { studentId }, orderBy: { createdAt: "desc" }, take: 50 }, "StudentCrmNote"),
    findManySafely<{
      id: string;
      category: string;
      subject: string;
      status: string;
      priority: string;
      assignedTo: string | null;
      createdAt: Date;
      updatedAt: Date;
    }>(prisma.supportTicket, { where: { studentId }, orderBy: { updatedAt: "desc" }, take: 50 }, "SupportTicket"),
  ]);

  const timeline = [
    ...notes.map((note) => ({
      id: note.id,
      type: "crm_note",
      title: note.visibility === "internal" ? "Internal CRM note" : "Student support note",
      detail: note.note,
      authorId: note.authorId,
      createdAt: toIso(note.createdAt),
      metadata: parseObject(note.metadataJson),
    })),
    ...tickets.map((ticket) => ({
      id: ticket.id,
      type: "support_ticket",
      title: ticket.subject,
      detail: `${ticket.category} ticket is ${ticket.status}.`,
      authorId: ticket.assignedTo || null,
      createdAt: toIso(ticket.createdAt),
      metadata: { priority: ticket.priority },
    })),
  ].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

  return {
    timeline,
    supportTickets: tickets.map((ticket) => ({ ...ticket, createdAt: toIso(ticket.createdAt), updatedAt: toIso(ticket.updatedAt) })),
  };
}

export async function getCrmTimelineForCurrentUser() {
  const userId = getServerUserId();
  if (!userId) return { timeline: [], supportTickets: [] };
  return getStudentCrmOverview(userId);
}

export async function getEmailTemplates() {
  const rows = await findManySafely<{
    templateKey: string;
    subject: string;
    bodyText: string;
    status: string;
    metadataJson: string;
    updatedAt: Date;
  }>(prisma.emailTemplate, { orderBy: { updatedAt: "desc" }, take: 50 }, "EmailTemplate");

  return rows.map((row) => ({ ...row, metadata: parseObject(row.metadataJson), updatedAt: toIso(row.updatedAt) }));
}

export async function getAiTeacherOperationalReadiness() {
  const [flags, knowledgeItems, promptTemplates, guardrails] = await Promise.all([
    findManySafely<{
      flagKey: string;
      enabled: boolean;
      owner: string | null;
      note: string | null;
      metadataJson: string;
      updatedAt: Date;
    }>(prisma.platformFeatureFlag, { where: { flagKey: { contains: "AI" } }, orderBy: { updatedAt: "desc" }, take: 20 }, "PlatformFeatureFlag"),
    findManySafely<{
      sourceId: string;
      sourceType: string;
      publicationStatus: string;
      reviewStatus: string;
      aiAllowed: boolean;
      referenceTitle: string;
      lastReviewedAt: Date | null;
      metadataJson: string;
    }>(prisma.aiTeacherKnowledgeItem, { orderBy: [{ aiAllowed: "desc" }, { updatedAt: "desc" }], take: 100 }, "AiTeacherKnowledgeItem"),
    findManySafely<{
      templateKey: string;
      version: string;
      status: string;
      body: string;
      metadataJson: string;
      updatedAt: Date;
    }>(prisma.aiTeacherPromptTemplate, { orderBy: [{ templateKey: "asc" }, { updatedAt: "desc" }], take: 100 }, "AiTeacherPromptTemplate"),
    findManySafely<{
      ruleKey: string;
      description: string;
      severity: string;
      active: boolean;
      metadataJson: string;
      updatedAt: Date;
    }>(prisma.aiTeacherGuardrail, { orderBy: [{ active: "desc" }, { severity: "asc" }, { ruleKey: "asc" }], take: 100 }, "AiTeacherGuardrail"),
  ]);

  const aiFlag = flags.find((flag) => flag.flagKey === "AI_TEACHER_ENABLED") || flags.find((flag) => flag.flagKey.includes("AI_TEACHER"));
  const enabledFromEnv = process.env.AI_TEACHER_ENABLED === "true";
  const enabled = Boolean(aiFlag?.enabled || enabledFromEnv);
  const allowedKnowledge = knowledgeItems.filter((item) => item.aiAllowed);

  return {
    readiness: {
      featureFlag: aiFlag ? `${aiFlag.flagKey}=${String(aiFlag.enabled)}` : `AI_TEACHER_ENABLED=${String(enabledFromEnv)}`,
      chatBuilt: enabled,
      contextApi: "/api/internal/ai-teacher/context",
      allowedContext: [
        "target band",
        "current estimated bands",
        "study plan",
        "weakness tags",
        "recent attempts",
        "wrong question categories",
        "feedback summaries",
        "vocabulary progress",
        "book progress",
        "AI-visible teacher notes",
        ...Array.from(new Set(allowedKnowledge.map((item) => item.sourceType))),
      ],
      blockedContext: [
        "billing payment methods",
        "private data from other students",
        "unpublished answer keys",
        "raw provider secrets",
        ...guardrails.filter((rule) => rule.active && rule.severity.includes("block")).map((rule) => rule.description),
      ],
      source: "production_ai_teacher_store",
      empty_state: knowledgeItems.length === 0 && promptTemplates.length === 0 && guardrails.length === 0 ? "No persisted AI Teacher readiness records are available yet." : null,
    },
    knowledgeItems: knowledgeItems.map((item) => ({
      ...item,
      aiAllowed: item.aiAllowed,
      metadata: parseObject(item.metadataJson),
      lastReviewedAt: toIso(item.lastReviewedAt) || "Not reviewed",
    })),
    promptTemplates: promptTemplates.map((template) => ({
      ...template,
      metadata: parseObject(template.metadataJson),
      lastReviewedAt: toIso(template.updatedAt),
    })),
    guardrails: guardrails.map((rule) => ({ ...rule, metadata: parseObject(rule.metadataJson), updatedAt: toIso(rule.updatedAt) })),
    featureFlags: flags.map((flag) => ({ ...flag, metadata: parseObject(flag.metadataJson), updatedAt: toIso(flag.updatedAt) })),
  };
}

export async function getOrchestrationProductionSummary() {
  const [stages, checklist, milestones, risks] = await Promise.all([
    findManySafely<{
      stageNumber: number;
      name: string;
      status: string;
      dependsOn: string | null;
      riskLevel: string;
      metadataJson: string;
      updatedAt: Date;
    }>(prisma.orchestrationStage, { orderBy: { stageNumber: "asc" }, take: 100 }, "OrchestrationStage"),
    findManySafely<{
      stage: number;
      itemKey: string;
      label: string;
      status: string;
      owner: string | null;
      metadataJson: string;
      updatedAt: Date;
    }>(prisma.deploymentChecklistItem, { orderBy: [{ stage: "asc" }, { itemKey: "asc" }], take: 200 }, "DeploymentChecklistItem"),
    findManySafely<{
      name: string;
      targetDate: string | null;
      status: string;
      gate: string;
      metadataJson: string;
      updatedAt: Date;
    }>(prisma.releaseMilestone, { orderBy: { updatedAt: "desc" }, take: 50 }, "ReleaseMilestone"),
    findManySafely<{
      risk: string;
      severity: string;
      likelihood: string;
      mitigation: string;
      owner: string;
      status: string;
      metadataJson: string;
      updatedAt: Date;
    }>(prisma.riskRegisterItem, { orderBy: [{ severity: "asc" }, { updatedAt: "desc" }], take: 100 }, "RiskRegisterItem"),
  ]);

  return {
    stagePackSummary: stages.map((stage) => ({
      stage: stage.stageNumber,
      name: stage.name,
      status: stage.status,
      focus: String(parseObject(stage.metadataJson).focus || stage.dependsOn || "No focus recorded yet."),
    })),
    dependencyMap: stages.map((stage) => ({
      stage: stage.stageNumber,
      name: stage.name,
      dependsOn: stage.dependsOn || "none",
      status: stage.status,
      risk: stage.riskLevel,
      metadata: parseObject(stage.metadataJson),
    })),
    acceptanceMatrix: checklist.map((item) => ({
      stage: item.stage,
      name: item.label,
      owner: item.owner || "Unassigned",
      acceptance: String(parseObject(item.metadataJson).acceptance || item.label),
      testCommand: String(parseObject(item.metadataJson).testCommand || "Not assigned"),
      risk: String(parseObject(item.metadataJson).risk || item.status),
      status: item.status,
    })),
    releaseMilestones: milestones.map((milestone) => ({
      milestone: milestone.name,
      date: milestone.targetDate || "TBD",
      status: milestone.status,
      gate: milestone.gate,
      metadata: parseObject(milestone.metadataJson),
    })),
    riskRegister: risks.map((risk) => ({ ...risk, metadata: parseObject(risk.metadataJson), updatedAt: toIso(risk.updatedAt) })),
    empty_state: stages.length === 0 && checklist.length === 0 && milestones.length === 0 && risks.length === 0 ? "No persisted orchestration records are available yet." : null,
    source: "production_orchestration_store",
  };
}
