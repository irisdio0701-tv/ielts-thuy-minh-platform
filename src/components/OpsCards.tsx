import { MetricCard, ProgressBar } from "@/components/Metrics";
import {
  contentQaDimensions,
  environmentRequirements,
  mobileReadiness,
  securityControls,
} from "@/modules/stages12to20/opsData";
import {
  getBugTriageTickets,
  getContentQaFlags,
  getContentQaReviews,
  getCrmTimelineForCurrentUser,
  getDeploymentLaunchChecklist,
  getEmailTemplates,
  getAiTeacherOperationalReadiness,
  getOrchestrationProductionSummary,
  getMlopsDatasets,
  getMlopsEngineVersions,
  getNotificationMessagesForCurrentUser,
  getPlatformFeatureFlags,
  getQaExecutionSummary,
  getSupportTicketsForCurrentScope,
} from "@/modules/ops/productionOpsDb";

function badge(status: string) {
  const cls = status.includes("critical") || status.includes("blocked") || status.includes("failed")
    ? "red"
    : status.includes("needs") || status.includes("open") || status.includes("planned") || status.includes("pending")
      ? "amber"
      : "green";
  return <span className={"badge " + cls}>{status}</span>;
}

function emptyState(message: string) {
  return <article className="card"><h3>No records yet</h3><p>{message}</p></article>;
}

export async function StagePackGrid() {
  const { stagePackSummary, empty_state } = await getOrchestrationProductionSummary();
  if (!stagePackSummary.length) return emptyState(empty_state || "No persisted orchestration stages are available yet.");
  return <section className="grid grid-3">{stagePackSummary.map((stage) => <article className="card" key={stage.stage}><p className="kicker">Stage {stage.stage}</p><h3>{stage.name}</h3>{badge(stage.status)}<p>{stage.focus}</p></article>)}</section>;
}

export function SystemHealthPanel() {
  const environment = process.env.NODE_ENV || "development";
  const database = process.env.DATABASE_URL ? "configured" : "missing";
  const storage = process.env.STORAGE_PROVIDER && process.env.STORAGE_BUCKET ? "configured" : "not ready";
  const worker = process.env.WORKER_QUEUE_URL || process.env.UPSTASH_REDIS_REST_URL ? "configured" : "needs queue";
  return <section className="grid grid-4"><MetricCard label="Environment" value={environment} detail="runtime environment" /><MetricCard label="Database" value={database} detail="health/db performs the live connection check" /><MetricCard label="Storage" value={storage} detail="health/storage validates object storage" /><MetricCard label="Worker" value={worker} detail="health/worker reports background job readiness" /></section>;
}

export async function FeatureFlagsTable() {
  const flags = await getPlatformFeatureFlags();
  if (!flags.length) return emptyState("No persisted platform feature flags are available yet.");
  return <div className="table-wrap"><table><thead><tr><th>Flag</th><th>Status</th><th>Owner</th><th>Note</th></tr></thead><tbody>{flags.map((flag) => <tr key={flag.flagKey}><td>{flag.flagKey}</td><td>{badge(flag.enabled ? "enabled" : "disabled")}</td><td>{flag.owner || "Unassigned"}</td><td>{flag.note || "No note recorded"}</td></tr>)}</tbody></table></div>;
}

export function SecurityControlsPanel() {
  return <section className="grid grid-2">{securityControls.map((item) => <article className="card" key={item.control}><h3>{item.control}</h3>{badge(item.status)}<p>{item.detail}</p></article>)}</section>;
}

export async function LaunchChecklistPanel() {
  const checklist = await getDeploymentLaunchChecklist();
  if (!checklist.length) return emptyState("No persisted deployment checklist items are available yet.");
  return <section className="grid grid-3">{checklist.map((item) => <article className="card" key={item.itemKey}><p className="kicker">Stage {item.stage} launch gate</p><h3>{item.label}</h3>{badge(item.status)}<p>Owner: {item.owner || "Unassigned"}</p></article>)}</section>;
}

export function EnvRequirementsPanel() {
  return <section className="grid grid-4">{environmentRequirements.map((key) => <MetricCard key={key} label={key} value={key.startsWith("NEXT_PUBLIC") ? "public" : "server"} detail="required before launch" />)}</section>;
}

export async function QaSuiteTable() {
  const { qaSuites } = await getQaExecutionSummary();
  if (!qaSuites.length) return emptyState("No persisted QA test suites are available yet.");
  return <div className="table-wrap"><table><thead><tr><th>Area</th><th>Suite</th><th>Status</th><th>Command</th><th>Risk</th></tr></thead><tbody>{qaSuites.map((suite) => <tr key={suite.suiteKey}><td>{suite.area}</td><td>{suite.suiteKey}</td><td>{badge(suite.status)}</td><td>{suite.command || "Not assigned"}</td><td>{badge(suite.riskLevel)}</td></tr>)}</tbody></table></div>;
}

export async function UatScriptsPanel() {
  const { uatScripts } = await getQaExecutionSummary();
  if (!uatScripts.length) return emptyState("No persisted UAT scripts are available yet.");
  return <section className="grid grid-3">{uatScripts.map((script) => <article className="card" key={script.scriptKey}><h3>{script.title}</h3><p>Owner: {script.owner || "Unassigned"}</p><p>File: {script.filePath || "Not attached"}</p>{badge(script.status)}</article>)}</section>;
}

export async function BugTriagePanel() {
  const bugs = await getBugTriageTickets();
  if (!bugs.length) return emptyState("No persisted bug triage tickets are available yet.");
  return <section className="grid grid-3">{bugs.map((bug) => <article className="card" key={bug.id}><p className="kicker">{bug.severity}</p><h3>{bug.title}</h3>{badge(bug.status)}<p>Owner: {bug.owner || "Unassigned"}</p><p>Source: {bug.source || "Not recorded"}</p></article>)}</section>;
}

export async function ContentQaPanel() {
  const items = await getContentQaReviews();
  if (!items.length) return emptyState("No persisted content QA reviews are available yet.");
  return <section className="grid grid-2">{items.map((item) => <article className="card" key={item.id}><p className="kicker">{item.skill}</p><h3>{item.contentId}</h3>{badge(item.lifecycleStatus)}<p>Reviewer: {item.reviewerId || "Unassigned"}. Compliance: {item.complianceStatus}. Score: {item.qualityScore}</p><ProgressBar value={item.qualityScore} /><p>Status updated from the persisted QA review store.</p></article>)}</section>;
}

export function ContentQaDimensionsPanel() {
  return <section className="grid grid-4">{contentQaDimensions.map((item) => <MetricCard key={item} label="QA dimension" value={item} />)}</section>;
}

export async function ContentReportsTable() {
  const reports = await getContentQaFlags();
  if (!reports.length) return emptyState("No persisted content issue reports are available yet.");
  return <div className="table-wrap"><table><thead><tr><th>Content</th><th>Reason</th><th>Status</th><th>Priority</th><th>Reporter</th></tr></thead><tbody>{reports.map((report) => <tr key={report.id}><td>{report.contentId}</td><td>{report.reason}</td><td>{badge(report.status)}</td><td>{badge(report.priority)}</td><td>{report.createdBy || "Unassigned"}</td></tr>)}</tbody></table></div>;
}

export async function MlopsDatasetTable() {
  const datasets = await getMlopsDatasets();
  if (!datasets.length) return emptyState("No persisted MLOps datasets are available yet.");
  return <div className="table-wrap"><table><thead><tr><th>Dataset</th><th>Version</th><th>Label type</th><th>Records</th><th>Anonymised</th><th>Status</th></tr></thead><tbody>{datasets.map((data) => <tr key={`${data.datasetId}-${data.version}`}><td>{data.name}</td><td>{data.version}</td><td>{data.labelType}</td><td>{data.recordCount}</td><td>{String(data.anonymised)}</td><td>{badge(data.status)}</td></tr>)}</tbody></table></div>;
}

export async function EngineVersionTable() {
  const engines = await getMlopsEngineVersions();
  if (!engines.length) return emptyState("No persisted scoring engine versions are available yet.");
  return <div className="table-wrap"><table><thead><tr><th>Engine</th><th>Version</th><th>Model</th><th>Active</th><th>Metrics</th><th>Rollback</th></tr></thead><tbody>{engines.map((engine) => <tr key={`${engine.engineName}-${engine.engineVersion}`}><td>{engine.engineName}</td><td>{engine.engineVersion}</td><td>{engine.modelName}</td><td>{badge(engine.active ? "active" : "inactive")}</td><td><pre>{JSON.stringify(engine.metrics, null, 2)}</pre></td><td>{engine.rollbackTo || "None"}</td></tr>)}</tbody></table></div>;
}

export async function NotificationCenterPanel() {
  const items = await getNotificationMessagesForCurrentUser();
  if (!items.length) return emptyState("No persisted notifications are available for the current user.");
  return <section className="grid grid-3">{items.map((item) => <article className="card" key={item.id}><p className="kicker">{item.type}</p><h3>{item.title}</h3>{badge(item.unread ? "unread" : "read")}<p>{item.body}</p>{item.actionHref ? <a className="button secondary" href={item.actionHref}>Open</a> : null}</article>)}</section>;
}

export async function SupportTicketsTable() {
  const tickets = await getSupportTicketsForCurrentScope();
  if (!tickets.length) return emptyState("No persisted support tickets are available yet.");
  return <div className="table-wrap"><table><thead><tr><th>Ticket</th><th>Category</th><th>Status</th><th>Priority</th><th>Assigned</th></tr></thead><tbody>{tickets.map((ticket) => <tr key={ticket.id}><td>{ticket.subject}</td><td>{ticket.category}</td><td>{badge(ticket.status)}</td><td>{badge(ticket.priority)}</td><td>{ticket.assignedTo || "Unassigned"}</td></tr>)}</tbody></table></div>;
}

export async function EmailTemplatePanel() {
  const templates = await getEmailTemplates();
  if (!templates.length) return emptyState("No persisted email templates are available yet.");
  return <section className="grid grid-4">{templates.map((template) => <MetricCard key={template.templateKey} label={template.templateKey} value={template.status} detail={template.subject} />)}</section>;
}

export async function CrmTimelinePanel() {
  const { timeline } = await getCrmTimelineForCurrentUser();
  if (!timeline.length) return emptyState("No persisted CRM timeline records are available yet.");
  return <section className="grid grid-3">{timeline.map((item) => <article className="card" key={item.id}><p className="kicker">{item.createdAt || "No date"}</p><h3>{item.title}</h3><p>{item.detail}</p></article>)}</section>;
}

export function MobileReadinessPanel() {
  return <section className="grid grid-3">{mobileReadiness.map((item) => <article className="card" key={item.area}><h3>{item.area}</h3>{badge(item.status)}<p>{item.target}</p></article>)}</section>;
}

export async function AiTeacherReadinessPanel() {
  const { readiness } = await getAiTeacherOperationalReadiness();
  return <section className="grid grid-3"><MetricCard label="Feature flag" value={readiness.featureFlag} detail="controlled by environment or persisted feature flag" /><MetricCard label="Chat enabled" value={String(readiness.chatBuilt)} detail="production AI remains disabled unless explicitly enabled" /><MetricCard label="Context API" value={readiness.contextApi} detail="internal, scoped to current student" /></section>;
}

export async function AiKnowledgeTable() {
  const { knowledgeItems } = await getAiTeacherOperationalReadiness();
  if (!knowledgeItems.length) return emptyState("No persisted AI Teacher knowledge items are available yet.");
  return <div className="table-wrap"><table><thead><tr><th>Source</th><th>Type</th><th>Published</th><th>Reviewed</th><th>AI allowed</th><th>Reference</th></tr></thead><tbody>{knowledgeItems.map((item) => <tr key={item.sourceId}><td>{item.sourceId}</td><td>{item.sourceType}</td><td>{item.publicationStatus}</td><td>{item.reviewStatus}</td><td>{badge(item.aiAllowed ? "allowed" : "blocked")}</td><td>{item.referenceTitle}</td></tr>)}</tbody></table></div>;
}

export async function PromptTemplateTable() {
  const { promptTemplates } = await getAiTeacherOperationalReadiness();
  if (!promptTemplates.length) return emptyState("No persisted AI Teacher prompt templates are available yet.");
  return <div className="table-wrap"><table><thead><tr><th>Template</th><th>Version</th><th>Status</th><th>Reviewed</th></tr></thead><tbody>{promptTemplates.map((template) => <tr key={`${template.templateKey}-${template.version}`}><td>{template.templateKey}</td><td>{template.version}</td><td>{badge(template.status)}</td><td>{template.lastReviewedAt}</td></tr>)}</tbody></table></div>;
}

export async function DependencyMapTable() {
  const { dependencyMap } = await getOrchestrationProductionSummary();
  if (!dependencyMap.length) return emptyState("No persisted orchestration dependency records are available yet.");
  return <div className="table-wrap"><table><thead><tr><th>Stage</th><th>Name</th><th>Depends on</th><th>Status</th><th>Risk</th></tr></thead><tbody>{dependencyMap.map((item) => <tr key={item.stage}><td>{item.stage}</td><td>{item.name}</td><td>{item.dependsOn}</td><td>{badge(item.status)}</td><td>{badge(item.risk)}</td></tr>)}</tbody></table></div>;
}

export async function AcceptanceMatrixTable() {
  const { acceptanceMatrix } = await getOrchestrationProductionSummary();
  if (!acceptanceMatrix.length) return emptyState("No persisted acceptance checklist records are available yet.");
  return <div className="table-wrap"><table><thead><tr><th>Stage</th><th>Owner</th><th>Acceptance</th><th>Test</th><th>Risk</th></tr></thead><tbody>{acceptanceMatrix.map((item) => <tr key={`${item.stage}-${item.name}`}><td>{item.stage} - {item.name}</td><td>{item.owner}</td><td>{item.acceptance}</td><td>{item.testCommand}</td><td>{badge(item.risk)}</td></tr>)}</tbody></table></div>;
}

export async function RiskRegisterTable() {
  const { riskRegister } = await getOrchestrationProductionSummary();
  if (!riskRegister.length) return emptyState("No persisted risk register records are available yet.");
  return <div className="table-wrap"><table><thead><tr><th>Risk</th><th>Severity</th><th>Likelihood</th><th>Mitigation</th><th>Owner</th><th>Status</th></tr></thead><tbody>{riskRegister.map((risk) => <tr key={risk.risk}><td>{risk.risk}</td><td>{badge(risk.severity)}</td><td>{risk.likelihood}</td><td>{risk.mitigation}</td><td>{risk.owner}</td><td>{badge(risk.status)}</td></tr>)}</tbody></table></div>;
}

export async function ReleaseMilestonesPanel() {
  const { releaseMilestones } = await getOrchestrationProductionSummary();
  if (!releaseMilestones.length) return emptyState("No persisted release milestones are available yet.");
  return <section className="grid grid-3">{releaseMilestones.map((item) => <article className="card" key={item.milestone}><p className="kicker">{item.date}</p><h3>{item.milestone}</h3>{badge(item.status)}<p>{item.gate}</p></article>)}</section>;
}

