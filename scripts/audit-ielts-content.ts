import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import type { IELTSQuestion } from "../src/modules/question-bank/ieltsQuestionBank";
import {
  classifyContentItemForIELTS,
  type IELTSContentClassification,
  type IELTSContentClassificationResult,
} from "../src/modules/content/ieltsContentClassifier";

type QuestionBankFile = IELTSQuestion[] | { questions?: IELTSQuestion[]; shardManifest?: string };
type ShardManifest = { shards?: Array<{ file: string; count: number }>; totals?: unknown };
type ListeningAudioManifestEntry = { questionId: string; audioPath: string; transcript?: string; renderedAt?: string };

type SourceQuestion = IELTSQuestion & {
  sourceFile: string;
  sourceImportBatch: string;
  linkedAttemptCount?: number;
};

type QaStatus = "pass" | "needs_fix" | "needs_rewrite" | "needs_human_review" | "retire";
type QaSeverity = "low" | "medium" | "high" | "critical";

type QuestionQaEntry = {
  contentId: string;
  testId: string | null;
  mockTestId: string | null;
  skill: string;
  section: string | null;
  passageOrPart: string | null;
  questionId: string;
  questionNumber: number | null;
  questionType: string;
  status: QaStatus;
  severity: QaSeverity;
  issueCategories: string[];
  diagnosis: string;
  recommendedFix: string;
  canAutoFix: boolean;
  humanReviewRequired: boolean;
  evidenceReference: string | null;
  answerKeyCheck: "pass" | "missing" | "mismatch_risk" | "not_applicable";
  explanationCheck: "pass" | "missing" | "weak" | "not_applicable";
  ieltsStyleCheck: "pass" | "risk" | "fail";
  difficultyEstimate: string | null;
  bandTarget: string | null;
  sourceImportBatch: string;
  duplicateGroupKey?: string;
  duplicateCount?: number;
  legacyClassification: IELTSContentClassification;
  legacyReasons: string[];
  sourceFile: string;
};

async function writeContentAuditEvent(action: string, status: string, payload: Record<string, unknown> = {}) {
  if (!process.env.DATABASE_URL) return;
  const prisma = new PrismaClient();
  try {
    await prisma.prodAuditLog.create({
      data: {
        actorId: null,
        action,
        entityType: "content_bank",
        entityId: "ielts-imports",
        previousStatus: null,
        newStatus: status,
        reviewerComments: typeof payload.errorMessage === "string" ? payload.errorMessage : null,
        payloadJson: JSON.stringify(payload),
      },
    });
  } catch {
    // Report files are authoritative if DB logging is unavailable.
  } finally {
    await prisma.$disconnect().catch(() => undefined);
  }
}

type AuditEntry = IELTSContentClassificationResult & {
  sourceImportBatch: string;
  duplicateGroupKey?: string;
  duplicateCount?: number;
};

const root = process.cwd();
const importsRoot = path.join(root, "data", "imports");
const reportsRoot = path.join(root, "reports");
const qaRoot = path.join(reportsRoot, "ielts-content-qa");
const legacyJsonReportPath = path.join(reportsRoot, "ielts-content-audit.json");
const legacyCsvReportPath = path.join(reportsRoot, "ielts-content-audit.csv");
const deleteCandidatesPath = path.join(reportsRoot, "delete-candidates.json");
const keepCandidatesPath = path.join(reportsRoot, "keep-candidates.json");
const needsReviewCandidatesPath = path.join(reportsRoot, "needs-review-candidates.json");
const readinessSummaryPath = path.join(reportsRoot, "content-readiness-summary.md");

function readJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
}

function writeJson(filePath: string, data: unknown) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + "\n", "utf8");
}

function fullAuditRequested() {
  return process.argv.includes("--full") || process.env.FULL_IELTS_CONTENT_AUDIT === "1";
}

function existingAuditIsUsable() {
  const summaryPath = path.join(qaRoot, "summary.md");
  const jsonPath = path.join(qaRoot, "question-audit.json");
  const csvPath = path.join(qaRoot, "question-audit.csv");
  if (!fs.existsSync(summaryPath) || !fs.existsSync(jsonPath) || !fs.existsSync(csvPath)) return null;
  const summaryStat = fs.statSync(summaryPath);
  const jsonStat = fs.statSync(jsonPath);
  const csvStat = fs.statSync(csvPath);
  const minTime = Math.min(summaryStat.mtimeMs, jsonStat.mtimeMs, csvStat.mtimeMs);
  const ageHours = (Date.now() - minTime) / 1000 / 60 / 60;
  const giantReport = jsonStat.size > 100 * 1024 * 1024;
  if (!giantReport || ageHours > 72) return null;
  return {
    summaryPath,
    jsonPath,
    csvPath,
    summaryBytes: summaryStat.size,
    jsonBytes: jsonStat.size,
    csvBytes: csvStat.size,
    ageHours: Math.round(ageHours * 10) / 10,
  };
}

async function writeExistingAuditFreshnessReport(existing: NonNullable<ReturnType<typeof existingAuditIsUsable>>) {
  const report = {
    generatedAt: new Date().toISOString(),
    status: "reused_existing_giant_audit",
    reason: "Existing per-question IELTS content QA reports are fresh and very large; release verification reuses them unless --full or FULL_IELTS_CONTENT_AUDIT=1 is supplied.",
    fullAuditCommand: "npm run audit:ielts-content -- --full",
    ...existing,
  };
  writeJson(path.join(qaRoot, "audit-freshness.json"), report);
  fs.writeFileSync(
    path.join(qaRoot, "audit-freshness.md"),
    [
      "# IELTS content audit freshness",
      "",
      `Generated: ${report.generatedAt}`,
      "",
      "- Status: reused_existing_giant_audit",
      `- Age hours: ${report.ageHours}`,
      `- question-audit.json bytes: ${report.jsonBytes}`,
      `- question-audit.csv bytes: ${report.csvBytes}`,
      "",
      "The full content audit can be forced with:",
      "",
      "```bash",
      report.fullAuditCommand,
      "```",
      "",
    ].join("\n"),
    "utf8",
  );
  await writeContentAuditEvent("content_audit_completed", "completed", {
    reusedExistingGiantAudit: true,
    questionAuditJsonBytes: existing.jsonBytes,
    ageHours: existing.ageHours,
  });
  console.log(JSON.stringify({ ok: true, reusedExistingGiantAudit: true, report: "reports/ielts-content-qa/audit-freshness.json" }, null, 2));
}

function writeJsonArray(filePath: string, entries: unknown[]) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, "[\n", "utf8");
  for (let index = 0; index < entries.length; index += 1) {
    fs.appendFileSync(filePath, JSON.stringify(entries[index]) + (index === entries.length - 1 ? "\n" : ",\n"), "utf8");
  }
  fs.appendFileSync(filePath, "]\n", "utf8");
}

function writeReportWithEntries(filePath: string, header: Record<string, unknown>, entries: unknown[]) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const safeHeader = { ...header };
  delete (safeHeader as { entries?: unknown }).entries;
  fs.writeFileSync(filePath, "{\n", "utf8");
  const headerEntries = Object.entries(safeHeader);
  for (const [index, [key, value]] of headerEntries.entries()) {
    fs.appendFileSync(filePath, `${JSON.stringify(key)}:${JSON.stringify(value)},\n`, "utf8");
    void index;
  }
  fs.appendFileSync(filePath, "\"entries\":[\n", "utf8");
  for (let index = 0; index < entries.length; index += 1) {
    fs.appendFileSync(filePath, JSON.stringify(entries[index]) + (index === entries.length - 1 ? "\n" : ",\n"), "utf8");
  }
  fs.appendFileSync(filePath, "]\n}\n", "utf8");
}

function asArray(data: QuestionBankFile) {
  if (Array.isArray(data)) return data;
  return data.questions ?? [];
}

function loadListeningAudioManifest() {
  const manifestPath = path.join(root, "data", "question-bank", "listening-audio-manifest.json");
  if (!fs.existsSync(manifestPath)) return new Map<string, ListeningAudioManifestEntry>();
  const data = readJson<Record<string, ListeningAudioManifestEntry>>(manifestPath);
  return new Map(Object.entries(data));
}

function loadReadingPassages(importDir: string) {
  const passagesPath = path.join(importDir, "reading-passages.json");
  if (!fs.existsSync(passagesPath)) return {} as Record<string, string>;
  return readJson<Record<string, string>>(passagesPath);
}

function hydrateQuestion(question: IELTSQuestion, importDir: string, passages: Record<string, string>, audioManifest: Map<string, ListeningAudioManifestEntry>): IELTSQuestion {
  let hydrated = question;
  if (question.skill === "reading" && !question.passage && question.passageRef && passages[question.passageRef]) {
    hydrated = { ...hydrated, passage: passages[question.passageRef] };
  }
  if (question.skill === "listening") {
    const audio = audioManifest.get(question.id);
    if (audio) hydrated = { ...hydrated, audioPath: audio.audioPath, audioScript: audio.transcript || hydrated.audioScript, audioStatus: "available" };
  }
  return hydrated;
}

function loadImportedQuestions() {
  const questions: SourceQuestion[] = [];
  const audioManifest = loadListeningAudioManifest();
  if (!fs.existsSync(importsRoot)) return questions;

  for (const entry of fs.readdirSync(importsRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const importDir = path.join(importsRoot, entry.name);
    const importPath = path.join(importDir, "imported-question-bank.json");
    if (!fs.existsSync(importPath)) continue;
    const passages = loadReadingPassages(importDir);
    try {
      const data = readJson<QuestionBankFile>(importPath);
      for (const question of asArray(data)) {
        questions.push({ ...hydrateQuestion(question, importDir, passages, audioManifest), sourceFile: importPath, sourceImportBatch: entry.name });
      }
      if (!Array.isArray(data) && data.shardManifest) {
        const manifestPath = path.join(importDir, data.shardManifest);
        if (!fs.existsSync(manifestPath)) continue;
        const manifest = readJson<ShardManifest>(manifestPath);
        for (const shard of manifest.shards ?? []) {
          const shardPath = path.join(importDir, shard.file);
          if (!fs.existsSync(shardPath)) continue;
          const shardData = readJson<QuestionBankFile>(shardPath);
          for (const question of asArray(shardData)) {
            questions.push({ ...hydrateQuestion(question, importDir, passages, audioManifest), sourceFile: shardPath, sourceImportBatch: entry.name });
          }
        }
      }
    } catch (error) {
      console.warn(`Skipping unreadable import file: ${importPath}`, error instanceof Error ? error.message : String(error));
    }
  }

  return questions;
}

function normalizeText(value: unknown) {
  if (typeof value !== "string") return "";
  return value.toLowerCase().replace(/[^a-z0-9]+/giu, " ").replace(/\s+/gu, " ").trim();
}

function duplicateKey(question: IELTSQuestion) {
  const questionText = normalizeText(question.question);
  if (!questionText || questionText.length < 24) return "";
  if (question.skill === "listening") {
    const sourcePack = normalizeText(question.sourcePack);
    const answer = normalizeText(question.answer);
    const section = normalizeText(question.subtopic);
    return [question.skill, question.type, sourcePack, section, questionText, answer].join("|");
  }
  return [question.skill, question.type, questionText, normalizeText(question.passageTitle), normalizeText(question.passage)].join("|");
}

function csvEscape(value: unknown) {
  const text = Array.isArray(value) ? value.join("; ") : String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

async function loadLinkedAttemptCounts() {
  const counts = new Map<string, number>();
  if (!process.env.DATABASE_URL) return counts;
  const prisma = new PrismaClient();
  try {
    const client = prisma as unknown as {
      prodStudentAnswer?: { groupBy(args: unknown): Promise<Array<{ questionId: string | null; _count: { _all: number } }>> };
    };
    if (!client.prodStudentAnswer) return counts;
    const grouped = await client.prodStudentAnswer.groupBy({ by: ["questionId"], _count: { _all: true } });
    for (const row of grouped) if (row.questionId) counts.set(row.questionId, row._count._all);
  } catch (error) {
    console.warn("Could not read linked attempt counts; continuing with zero counts.", error instanceof Error ? error.message : String(error));
  } finally {
    await prisma.$disconnect().catch(() => undefined);
  }
  return counts;
}

function mapIssueCategories(reasons: string[], question: IELTSQuestion, duplicateCount: number) {
  const categories = new Set<string>();
  const combined = reasons.join(" ").toLowerCase();
  if (/answer_key|missing_answer/.test(combined)) categories.add("missing_answer_key");
  if (/evidence|paragraph|timestamp|transcript/.test(combined)) categories.add("missing_evidence");
  if (/explanation/.test(combined)) categories.add("explanation_missing");
  if (/invalid_or_unclear|not_ielts|non_ielts/.test(combined)) categories.add("not_ielts_style");
  if (/copyright|official/.test(combined)) categories.add("copyright_risk");
  if (/placeholder|metadata_only/.test(combined)) categories.add("weak_question");
  if (/audio/.test(combined) && question.skill === "listening") categories.add("bad_audio_readiness");
  if (/rubric/.test(combined) && question.skill === "writing") categories.add("bad_writing_prompt");
  if (/rubric|speaking_part|timing/.test(combined) && question.skill === "speaking") categories.add("bad_speaking_prompt");
  if (duplicateCount > 1) categories.add("duplicate_question");
  if (/official\s+ielts|real\s+ielts|cambridge\s+ielts/i.test([question.question, question.explanation, question.blueprint, question.sourcePack].join(" ").replace(/Not an official IELTS test/giu, ""))) categories.add("official_claim_risk");
  if (!categories.size) categories.add("none");
  return Array.from(categories);
}

function qaStatusFrom(classification: IELTSContentClassification, categories: string[], duplicateCount: number): QaStatus {
  if (classification === "DELETE_CANDIDATE" || classification === "ARCHIVE_INSTEAD_OF_DELETE") return "retire";
  if (categories.includes("copyright_risk") || categories.includes("official_claim_risk")) return "needs_human_review";
  if (duplicateCount > 1) return "needs_human_review";
  if (classification === "BLOCK") return categories.includes("not_ielts_style") ? "needs_rewrite" : "needs_fix";
  if (classification === "KEEP_NEEDS_REVIEW" || classification === "UNKNOWN_REVIEW_REQUIRED") return "needs_human_review";
  return "pass";
}

function severityFrom(status: QaStatus, categories: string[]): QaSeverity {
  if (status === "retire" || categories.includes("copyright_risk") || categories.includes("official_claim_risk")) return "critical";
  if (status === "needs_rewrite" || categories.includes("missing_answer_key") || categories.includes("bad_audio_readiness")) return "high";
  if (status === "needs_fix" || status === "needs_human_review") return "medium";
  return "low";
}

function questionNumber(id: string) {
  const match = id.match(/(\d{1,6})(?!.*\d)/u);
  return match ? Number(match[1]) : null;
}

function answerKeyCheck(question: IELTSQuestion, categories: string[]): QuestionQaEntry["answerKeyCheck"] {
  if (question.skill === "writing" || question.skill === "speaking") return "not_applicable";
  if (!question.answer && !(question.alternatives || []).length) return "missing";
  if (categories.includes("answer_mismatch")) return "mismatch_risk";
  return "pass";
}

function explanationCheck(question: IELTSQuestion): QuestionQaEntry["explanationCheck"] {
  if (question.skill === "writing" || question.skill === "speaking") return "not_applicable";
  if (!question.explanation) return "missing";
  if (question.explanation.trim().length < 40) return "weak";
  return "pass";
}

function toQaEntry(question: SourceQuestion, result: IELTSContentClassificationResult, duplicateGroupKey: string | undefined, duplicateCount: number): QuestionQaEntry {
  const categories = mapIssueCategories(result.reasons, question, duplicateCount);
  const status = qaStatusFrom(result.classification, categories, duplicateCount);
  const severity = severityFrom(status, categories);
  return {
    contentId: question.id,
    testId: question.passageRef || question.passageTitle || null,
    mockTestId: null,
    skill: question.skill,
    section: question.subtopic || null,
    passageOrPart: question.skill === "speaking" ? question.typeLabel : question.passageTitle || question.subtopic || null,
    questionId: question.id,
    questionNumber: questionNumber(question.id),
    questionType: question.typeLabel || question.type || "unknown",
    status,
    severity,
    issueCategories: categories,
    diagnosis: result.reasons.join("; ") || "No deterministic QA issue found.",
    recommendedFix: status === "pass" ? "No action required from deterministic QA." : result.recommendedAction,
    canAutoFix: categories.every((category) => ["none", "duplicate_question"].includes(category)) && status !== "retire",
    humanReviewRequired: status !== "pass" || categories.includes("duplicate_question"),
    evidenceReference: question.blueprint || question.explanation || question.audioScript?.slice(0, 160) || null,
    answerKeyCheck: answerKeyCheck(question, categories),
    explanationCheck: explanationCheck(question),
    ieltsStyleCheck: result.detectedExamFamily === "IELTS" ? "pass" : result.detectedExamFamily === "UNKNOWN" ? "risk" : "fail",
    difficultyEstimate: question.level || question.band || null,
    bandTarget: question.band || null,
    sourceImportBatch: question.sourceImportBatch,
    duplicateGroupKey: duplicateCount > 1 ? duplicateGroupKey : undefined,
    duplicateCount: duplicateCount > 1 ? duplicateCount : undefined,
    legacyClassification: result.classification,
    legacyReasons: result.reasons,
    sourceFile: question.sourceFile,
  };
}

function summarizeLegacy(entries: AuditEntry[]) {
  const byClassification: Record<IELTSContentClassification, number> = {
    KEEP: 0,
    KEEP_NEEDS_REVIEW: 0,
    BLOCK: 0,
    DELETE_CANDIDATE: 0,
    ARCHIVE_INSTEAD_OF_DELETE: 0,
    UNKNOWN_REVIEW_REQUIRED: 0,
  };
  const bySkill: Record<string, number> = {};
  const byExamFamily: Record<string, number> = {};
  const missingFieldCounts: Record<string, number> = {};
  const reasonCounts: Record<string, number> = {};
  for (const entry of entries) {
    byClassification[entry.classification] += 1;
    bySkill[entry.skill] = (bySkill[entry.skill] ?? 0) + 1;
    byExamFamily[entry.detectedExamFamily] = (byExamFamily[entry.detectedExamFamily] ?? 0) + 1;
    for (const field of entry.missingFields) missingFieldCounts[field] = (missingFieldCounts[field] ?? 0) + 1;
    for (const reason of entry.reasons) reasonCounts[reason] = (reasonCounts[reason] ?? 0) + 1;
  }
  return { byClassification, bySkill, byExamFamily, missingFieldCounts, reasonCounts };
}

function summarizeQa(entries: QuestionQaEntry[]) {
  const byStatus: Record<QaStatus, number> = { pass: 0, needs_fix: 0, needs_rewrite: 0, needs_human_review: 0, retire: 0 };
  const bySeverity: Record<QaSeverity, number> = { low: 0, medium: 0, high: 0, critical: 0 };
  const bySkill: Record<string, number> = {};
  const issueCategoryCounts: Record<string, number> = {};
  const questionTypeDistribution: Record<string, number> = {};
  for (const entry of entries) {
    byStatus[entry.status] += 1;
    bySeverity[entry.severity] += 1;
    bySkill[entry.skill] = (bySkill[entry.skill] ?? 0) + 1;
    questionTypeDistribution[entry.questionType] = (questionTypeDistribution[entry.questionType] ?? 0) + 1;
    for (const issue of entry.issueCategories) issueCategoryCounts[issue] = (issueCategoryCounts[issue] ?? 0) + 1;
  }
  return { byStatus, bySeverity, bySkill, issueCategoryCounts, questionTypeDistribution };
}

function writeLegacyCsv(entries: AuditEntry[]) {
  const headers = ["id", "skill", "taskType", "currentStatus", "classification", "confidence", "detectedExamFamily", "safeToHardDelete", "linkedAttemptCount", "reasons", "missingFields", "recommendedAction", "sourceImportBatch", "sourceFile"];
  const rows = [headers.join(",")];
  for (const entry of entries) {
    rows.push([entry.id, entry.skill, entry.taskType, entry.currentStatus, entry.classification, entry.confidence.toFixed(2), entry.detectedExamFamily, entry.safeToHardDelete, entry.linkedAttemptCount, entry.reasons, entry.missingFields, entry.recommendedAction, entry.sourceImportBatch, entry.sourceFile].map(csvEscape).join(","));
  }
  fs.mkdirSync(path.dirname(legacyCsvReportPath), { recursive: true });
  fs.writeFileSync(legacyCsvReportPath, rows.join("\n") + "\n", "utf8");
}

function writeQaCsv(entries: QuestionQaEntry[]) {
  const headers = ["contentId", "skill", "questionType", "status", "severity", "issueCategories", "diagnosis", "recommendedFix", "humanReviewRequired", "answerKeyCheck", "explanationCheck", "ieltsStyleCheck", "sourceImportBatch"];
  const rows = [headers.join(",")];
  for (const entry of entries) {
    rows.push([entry.contentId, entry.skill, entry.questionType, entry.status, entry.severity, entry.issueCategories, entry.diagnosis, entry.recommendedFix, entry.humanReviewRequired, entry.answerKeyCheck, entry.explanationCheck, entry.ieltsStyleCheck, entry.sourceImportBatch].map(csvEscape).join(","));
  }
  fs.mkdirSync(qaRoot, { recursive: true });
  fs.writeFileSync(path.join(qaRoot, "question-audit.csv"), rows.join("\n") + "\n", "utf8");
}

function writeSummaryMarkdown(entries: QuestionQaEntry[], summary: ReturnType<typeof summarizeQa>) {
  const lines = [
    "# IELTS THÙY MINH Content QA Summary",
    "",
    `Generated at: ${new Date().toISOString()}`,
    "",
    "Policy: IELTS-style academic practice material. Not an official IELTS test.",
    "",
    `Total questions/tasks audited: ${entries.length}`,
    "",
    "## QA status counts",
    "",
    ...Object.entries(summary.byStatus).map(([key, value]) => `- ${key}: ${value}`),
    "",
    "## Severity counts",
    "",
    ...Object.entries(summary.bySeverity).map(([key, value]) => `- ${key}: ${value}`),
    "",
    "## Skill distribution",
    "",
    ...Object.entries(summary.bySkill).map(([key, value]) => `- ${key}: ${value}`),
    "",
    "## Top issue categories",
    "",
    ...Object.entries(summary.issueCategoryCounts).sort((a, b) => b[1] - a[1]).slice(0, 30).map(([key, value]) => `- ${key}: ${value}`),
    "",
    "## Publish rule",
    "",
    "Critical, retire, needs_rewrite, and needs_human_review items must not become learner-ready without teacher/admin review. Listening learner-ready still requires approved audioUrl.",
  ];
  fs.writeFileSync(path.join(qaRoot, "summary.md"), lines.join("\n") + "\n", "utf8");
  fs.writeFileSync(readinessSummaryPath, lines.join("\n") + "\n", "utf8");
}

function writeRecommendationFiles(entries: QuestionQaEntry[]) {
  const needsWork = entries.filter((entry) => entry.status !== "pass");
  const critical = entries.filter((entry) => entry.severity === "critical" || entry.status === "retire");
  const recommendationLines = [
    "# IELTS Content QA Fix Recommendations",
    "",
    `Generated at: ${new Date().toISOString()}`,
    "",
    ...needsWork.slice(0, 500).map((entry) => `- ${entry.contentId} (${entry.skill}, ${entry.status}, ${entry.severity}): ${entry.diagnosis} Recommended: ${entry.recommendedFix}`),
    needsWork.length > 500 ? `\nShowing first 500 of ${needsWork.length} items. See question-audit.json for all records.` : "",
  ];
  const criticalLines = [
    "# Critical IELTS Content QA Issues",
    "",
    `Generated at: ${new Date().toISOString()}`,
    "",
    ...critical.slice(0, 500).map((entry) => `- ${entry.contentId} (${entry.skill}): ${entry.issueCategories.join(", ")} - ${entry.diagnosis}`),
    critical.length > 500 ? `\nShowing first 500 of ${critical.length} critical/retire items. See question-audit.json for all records.` : "",
  ];
  fs.writeFileSync(path.join(qaRoot, "fix-recommendations.md"), recommendationLines.join("\n") + "\n", "utf8");
  fs.writeFileSync(path.join(qaRoot, "critical-issues.md"), criticalLines.join("\n") + "\n", "utf8");
}

function writeMockReadiness(entries: QuestionQaEntry[]) {
  const counts = summarizeQa(entries);
  const lines = [
    "# Mock Test Readiness QA",
    "",
    `Generated at: ${new Date().toISOString()}`,
    "",
    "A full Academic mock test must contain Listening 40, Reading 40, Writing 2, Speaking Part 1/2/3. Objective modules require answer keys and Listening requires approved audio.",
    "",
    `Reading candidates passing deterministic QA: ${entries.filter((entry) => entry.skill === "reading" && entry.status === "pass").length}`,
    `Listening candidates passing deterministic QA: ${entries.filter((entry) => entry.skill === "listening" && entry.status === "pass").length}`,
    `Writing candidates passing deterministic QA: ${entries.filter((entry) => entry.skill === "writing" && entry.status === "pass").length}`,
    `Speaking candidates passing deterministic QA: ${entries.filter((entry) => entry.skill === "speaking" && entry.status === "pass").length}`,
    "",
    `Critical blockers: ${counts.bySeverity.critical}`,
    `Human review required: ${counts.byStatus.needs_human_review}`,
  ];
  fs.writeFileSync(path.join(qaRoot, "mock-test-readiness.md"), lines.join("\n") + "\n", "utf8");
}


function writeProductionBlockerFiles(entries: QuestionQaEntry[]) {
  const blockerCategories = new Set([
    "answer_mismatch",
    "missing_answer_key",
    "duplicate_group",
    "duplicate_question",
    "bad_audio_readiness",
    "copyright_risk",
    "official_claim_risk",
    "not_ielts_style",
  ]);
  const isProductionBlocker = (entry: QuestionQaEntry) =>
    entry.severity === "critical" ||
    entry.status === "needs_human_review" ||
    entry.status === "needs_rewrite" ||
    entry.status === "retire" ||
    entry.issueCategories.some((issue) => blockerCategories.has(issue));
  const blockers = entries.filter(isProductionBlocker);
  const humanReview = entries.filter((entry) => entry.humanReviewRequired || entry.status === "needs_human_review" || entry.status === "needs_rewrite");
  const retireCandidates = entries.filter((entry) => entry.status === "retire" || entry.issueCategories.includes("copyright_risk"));
  const safeAutoFixCandidates = entries.filter((entry) =>
    entry.issueCategories.includes("official_claim_risk") ||
    entry.issueCategories.includes("bad_audio_readiness") ||
    entry.diagnosis.toLowerCase().includes("numbering")
  );

  const blockerLines = [
    "# IELTS Content Production Blockers",
    "",
    `Generated at: ${new Date().toISOString()}`,
    "",
    "These rows must not be silently approved. Critical, human-review, answer-key, duplicate, copyright, audio-readiness, and wording risks block full production until fixed, retired, or manually approved.",
    "",
    `Total production blockers: ${blockers.length}`,
    `Critical blockers: ${blockers.filter((entry) => entry.severity === "critical").length}`,
    `Needs human review: ${humanReview.length}`,
    `Retire candidates: ${retireCandidates.length}`,
    "",
    "## Top blockers",
    "",
    ...blockers.slice(0, 500).map((entry) => `- ${entry.contentId} (${entry.skill}, ${entry.status}, ${entry.severity}): ${entry.issueCategories.join(", ")} - ${entry.diagnosis}`),
    blockers.length > 500 ? `\nShowing first 500 of ${blockers.length}. See human-review-queue.csv and question-audit.json for all rows.` : "",
  ];
  fs.writeFileSync(path.join(qaRoot, "production-blockers.md"), blockerLines.join("\n") + "\n", "utf8");

  const reviewHeaders = ["contentId", "skill", "questionType", "status", "severity", "issueCategories", "diagnosis", "recommendedFix", "answerKeyCheck", "explanationCheck", "ieltsStyleCheck", "sourceImportBatch"];
  const reviewRows = [reviewHeaders.join(",")];
  for (const entry of humanReview) {
    reviewRows.push([entry.contentId, entry.skill, entry.questionType, entry.status, entry.severity, entry.issueCategories, entry.diagnosis, entry.recommendedFix, entry.answerKeyCheck, entry.explanationCheck, entry.ieltsStyleCheck, entry.sourceImportBatch].map(csvEscape).join(","));
  }
  fs.writeFileSync(path.join(qaRoot, "human-review-queue.csv"), reviewRows.join("\n") + "\n", "utf8");

  const retireHeaders = ["contentId", "skill", "questionType", "status", "severity", "issueCategories", "diagnosis", "recommendedFix", "sourceImportBatch"];
  const retireRows = [retireHeaders.join(",")];
  for (const entry of retireCandidates) {
    retireRows.push([entry.contentId, entry.skill, entry.questionType, entry.status, entry.severity, entry.issueCategories, entry.diagnosis, entry.recommendedFix, entry.sourceImportBatch].map(csvEscape).join(","));
  }
  fs.writeFileSync(path.join(qaRoot, "retire-candidates.csv"), retireRows.join("\n") + "\n", "utf8");

  const fixLines = [
    "# Content QA Auto-fix Log",
    "",
    `Generated at: ${new Date().toISOString()}`,
    "",
    "No answer keys, ambiguous questions, copyright risks, or major pedagogical rewrites were auto-approved. This script only reports safe candidates and production gates.",
    "",
    `Safe auto-fix candidates identified: ${safeAutoFixCandidates.length}`,
    "",
    ...safeAutoFixCandidates.slice(0, 500).map((entry) => `- ${entry.contentId} (${entry.skill}): ${entry.issueCategories.join(", ")} - recommended: ${entry.recommendedFix}`),
    safeAutoFixCandidates.length > 500 ? `\nShowing first 500 of ${safeAutoFixCandidates.length}.` : "",
  ];
  fs.writeFileSync(path.join(qaRoot, "auto-fix-log.md"), fixLines.join("\n") + "\n", "utf8");
}
async function main() {
  await writeContentAuditEvent("content_audit_started", "started", { script: "audit-ielts-content" });
  const existing = fullAuditRequested() ? null : existingAuditIsUsable();
  if (existing) {
    await writeExistingAuditFreshnessReport(existing);
    return;
  }
  const questions = loadImportedQuestions();
  const linkedCounts = await loadLinkedAttemptCounts();
  const duplicateBuckets = new Map<string, SourceQuestion[]>();
  for (const question of questions) {
    const key = duplicateKey(question);
    if (!key) continue;
    const bucket = duplicateBuckets.get(key) ?? [];
    bucket.push(question);
    duplicateBuckets.set(key, bucket);
  }

  const legacyEntries: AuditEntry[] = [];
  const qaEntries: QuestionQaEntry[] = [];

  for (const question of questions) {
    const linkedAttemptCount = linkedCounts.get(question.id) ?? 0;
    const duplicateGroupKey = duplicateKey(question);
    const duplicateCount = duplicateGroupKey ? duplicateBuckets.get(duplicateGroupKey)?.length ?? 0 : 0;
    const duplicateReviewRequired = duplicateCount > 1 && question.sourcePack !== "ielts_academic_listening_pack_v1";
    const result = classifyContentItemForIELTS({ ...question, linkedAttemptCount, sourceFile: question.sourceFile });
    const reasons = [...result.reasons];
    if (duplicateReviewRequired) reasons.push("duplicate_or_near_duplicate_prompt_group");
    const legacy = {
      ...result,
      reasons: Array.from(new Set(reasons)),
      classification: result.classification === "KEEP" && duplicateReviewRequired ? "KEEP_NEEDS_REVIEW" : result.classification,
      recommendedAction: result.classification === "KEEP" && duplicateReviewRequired ? "Keep blocked from auto-publish until duplicate group is reviewed." : result.recommendedAction,
      sourceImportBatch: question.sourceImportBatch,
      sourceFile: question.sourceFile,
      duplicateGroupKey: duplicateReviewRequired ? duplicateGroupKey : undefined,
      duplicateCount: duplicateReviewRequired ? duplicateCount : undefined,
    } satisfies AuditEntry;
    legacyEntries.push(legacy);
    qaEntries.push(toQaEntry(question, legacy, duplicateReviewRequired ? duplicateGroupKey : undefined, duplicateCount));
  }

  const deleteCandidates = legacyEntries.filter((entry) => entry.classification === "DELETE_CANDIDATE" || entry.classification === "ARCHIVE_INSTEAD_OF_DELETE");
  const keepCandidates = legacyEntries.filter((entry) => entry.classification === "KEEP");
  const needsReviewCandidates = legacyEntries.filter((entry) => entry.classification === "KEEP_NEEDS_REVIEW" || entry.classification === "BLOCK" || entry.classification === "UNKNOWN_REVIEW_REQUIRED");
  const legacySummary = summarizeLegacy(legacyEntries);
  const qaSummary = summarizeQa(qaEntries);

  writeReportWithEntries(legacyJsonReportPath, { generatedAt: new Date().toISOString(), policy: "IELTS_ACADEMIC_ONLY_CONTENT_AUDIT_V2", totalScanned: legacyEntries.length, summary: legacySummary }, legacyEntries);
  writeLegacyCsv(legacyEntries);
  writeJsonArray(deleteCandidatesPath, deleteCandidates);
  writeJsonArray(keepCandidatesPath, keepCandidates);
  writeJsonArray(needsReviewCandidatesPath, needsReviewCandidates);

  writeReportWithEntries(path.join(qaRoot, "question-audit.json"), { generatedAt: new Date().toISOString(), policy: "IELTS_THUY_MINH_PER_QUESTION_QA_V1", totalAudited: qaEntries.length, summary: qaSummary }, qaEntries);
  writeQaCsv(qaEntries);
  writeSummaryMarkdown(qaEntries, qaSummary);
  writeRecommendationFiles(qaEntries);
  writeMockReadiness(qaEntries);
  writeProductionBlockerFiles(qaEntries);

  if (process.env.DATABASE_URL) {
    const prisma = new PrismaClient();
    try {
      await prisma.prodAuditLog.create({
        data: {
          actorId: null,
          action: "content_audit_completed",
          entityType: "content_bank",
          entityId: "ielts-imports",
          previousStatus: null,
          newStatus: "completed",
          reviewerComments: null,
          payloadJson: JSON.stringify({ totalAudited: qaEntries.length, summary: qaSummary, reportRoot: qaRoot }),
        },
      });
    } catch {
      // Audit report files are authoritative if DB logging is unavailable.
    } finally {
      await prisma.$disconnect().catch(() => undefined);
    }
  }

  console.log(JSON.stringify({
    totalAudited: qaEntries.length,
    qaRoot,
    byStatus: qaSummary.byStatus,
    bySeverity: qaSummary.bySeverity,
    bySkill: qaSummary.bySkill,
    reports: [
      path.join(qaRoot, "summary.md"),
      path.join(qaRoot, "question-audit.json"),
      path.join(qaRoot, "question-audit.csv"),
      path.join(qaRoot, "fix-recommendations.md"),
      path.join(qaRoot, "critical-issues.md"),
      path.join(qaRoot, "mock-test-readiness.md"),
      path.join(qaRoot, "production-blockers.md"),
      path.join(qaRoot, "human-review-queue.csv"),
      path.join(qaRoot, "auto-fix-log.md"),
      path.join(qaRoot, "retire-candidates.csv"),
    ],
  }, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack || error.message : String(error));
  writeContentAuditEvent("content_audit_failed", "failed", { errorMessage: error instanceof Error ? error.message : String(error) })
    .finally(() => process.exit(1));
});


