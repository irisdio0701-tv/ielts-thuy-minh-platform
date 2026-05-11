import fs from "node:fs";
import path from "node:path";
import { DEFAULT_CONTENT_PUBLISH_MODE, evaluateAutomatedQuestionQa, type AutoQaResult, type ContentPublishMode } from "@/modules/content/automatedContentQa";
import { getImportedQuestionBankItems, type IELTSQuestion, type QuestionSkill } from "@/modules/question-bank/ieltsQuestionBank";

export type AutoQaReportEntry = AutoQaResult & {
  title: string;
  sourcePack: string;
  currentStatus: string;
  questionPreview: string;
};

export type AutoQaBatchApprovalReport = {
  generatedAt: string;
  publishMode: ContentPublishMode;
  warning: string;
  totalScanned: number;
  readyForPublish: number;
  needsReview: number;
  blocked: number;
  bySkill: Record<QuestionSkill, { total: number; readyForPublish: number; needsReview: number; blocked: number }>;
  byRiskLevel: Record<"low" | "medium" | "high", number>;
  byWorkflowStatus: Record<string, number>;
  entries: AutoQaReportEntry[];
};

function getReportsPath() {
  return path.join(process.cwd(), "reports", "auto-qa-content-report.json");
}

function currentPublishMode(): ContentPublishMode {
  const raw = String(process.env.CONTENT_PUBLISH_MODE || DEFAULT_CONTENT_PUBLISH_MODE);
  return raw === "strict_human_review" || raw === "trusted_auto_publish" || raw === "auto_qa_batch_approval"
    ? raw
    : DEFAULT_CONTENT_PUBLISH_MODE;
}

function preview(question: IELTSQuestion) {
  return String(question.question || "").replace(/\s+/gu, " ").trim().slice(0, 180);
}

function makeEntry(question: IELTSQuestion): AutoQaReportEntry {
  const result = evaluateAutomatedQuestionQa(question);
  return {
    ...result,
    title: question.passageTitle || question.topic || question.id,
    sourcePack: question.sourcePack || "missing source",
    currentStatus: question.status || "unknown",
    questionPreview: preview(question),
  };
}

export function buildAutoQaBatchApprovalReport(questions = getImportedQuestionBankItems()): AutoQaBatchApprovalReport {
  const entries = questions.map(makeEntry);
  const bySkill: AutoQaBatchApprovalReport["bySkill"] = {
    reading: { total: 0, readyForPublish: 0, needsReview: 0, blocked: 0 },
    listening: { total: 0, readyForPublish: 0, needsReview: 0, blocked: 0 },
    writing: { total: 0, readyForPublish: 0, needsReview: 0, blocked: 0 },
    speaking: { total: 0, readyForPublish: 0, needsReview: 0, blocked: 0 },
  };
  const byRiskLevel = { low: 0, medium: 0, high: 0 };
  const byWorkflowStatus: Record<string, number> = {};

  for (const entry of entries) {
    if (entry.skill === "reading" || entry.skill === "listening" || entry.skill === "writing" || entry.skill === "speaking") {
      bySkill[entry.skill].total += 1;
      if (entry.workflowStatus === "ready_for_publish") bySkill[entry.skill].readyForPublish += 1;
      else if (entry.riskLevel === "medium" || entry.workflowStatus === "needs_teacher_review" || entry.workflowStatus === "needs_admin_review") bySkill[entry.skill].needsReview += 1;
      else bySkill[entry.skill].blocked += 1;
    }
    byRiskLevel[entry.riskLevel] += 1;
    byWorkflowStatus[entry.workflowStatus] = (byWorkflowStatus[entry.workflowStatus] || 0) + 1;
  }

  const readyForPublish = entries.filter((entry) => entry.workflowStatus === "ready_for_publish").length;
  const needsReview = entries.filter((entry) => entry.riskLevel === "medium" || entry.workflowStatus === "needs_teacher_review" || entry.workflowStatus === "needs_admin_review").length;
  const blocked = entries.length - readyForPublish - needsReview;

  return {
    generatedAt: new Date().toISOString(),
    publishMode: currentPublishMode(),
    warning: currentPublishMode() === "trusted_auto_publish"
      ? "Trusted Auto-Publish is enabled. Only verified trusted sources may auto-publish after QA."
      : "Default mode is auto_qa_batch_approval: low-risk items can become ready_for_publish, but batch owner approval is still required before live publishing.",
    totalScanned: entries.length,
    readyForPublish,
    needsReview,
    blocked,
    bySkill,
    byRiskLevel,
    byWorkflowStatus,
    entries,
  };
}

export function writeAutoQaBatchApprovalReport(report = buildAutoQaBatchApprovalReport()) {
  const reportPath = getReportsPath();
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + "\n", "utf8");
  fs.writeFileSync(path.join(path.dirname(reportPath), "auto-qa-ready-for-publish.json"), JSON.stringify(report.entries.filter((entry) => entry.workflowStatus === "ready_for_publish"), null, 2) + "\n", "utf8");
  fs.writeFileSync(path.join(path.dirname(reportPath), "auto-qa-needs-review.json"), JSON.stringify(report.entries.filter((entry) => entry.riskLevel === "medium" || entry.workflowStatus === "needs_teacher_review" || entry.workflowStatus === "needs_admin_review"), null, 2) + "\n", "utf8");
  fs.writeFileSync(path.join(path.dirname(reportPath), "auto-qa-blocked.json"), JSON.stringify(report.entries.filter((entry) => entry.riskLevel === "high" && entry.workflowStatus !== "ready_for_publish"), null, 2) + "\n", "utf8");
  return reportPath;
}

export function readAutoQaBatchApprovalReport() {
  const reportPath = getReportsPath();
  if (!fs.existsSync(reportPath)) return buildAutoQaBatchApprovalReport();
  try {
    return JSON.parse(fs.readFileSync(reportPath, "utf8")) as AutoQaBatchApprovalReport;
  } catch {
    return buildAutoQaBatchApprovalReport();
  }
}
