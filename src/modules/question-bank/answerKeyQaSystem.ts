export type AnswerKeyQaReport = {
  generatedAt: string;
  auditedConcreteQuestions: number;
  automatedQaVerifiedConcrete: number;
  needsReviewConcrete: number;
  virtualUniverseQuestions: number;
  automatedQaVerifiedVirtual: number;
  blockedVirtual: number;
  issueCounts: Record<string, number>;
  failedQuestionIds: string[];
  sampleIssues: Array<{
    questionId: string;
    skill: string;
    type: string;
    issues: Array<{ code: string; severity: string; message: string }>;
  }>;
  policy: string;
};

export function getAnswerKeyQaReportPath() {
  const path = require("path") as typeof import("path");
  return path.join(process.cwd(), "data", "question-bank", "answer-key-qa-report.json");
}

export function readAnswerKeyQaReport(): AnswerKeyQaReport | null {
  if (typeof window !== "undefined") return null;
  try {
    const fs = require("fs") as typeof import("fs");
    const reportPath = getAnswerKeyQaReportPath();
    if (!fs.existsSync(reportPath)) return null;
    return JSON.parse(fs.readFileSync(reportPath, "utf8")) as AnswerKeyQaReport;
  } catch {
    return null;
  }
}

export function getAnswerKeyQaSummary() {
  const report = readAnswerKeyQaReport();
  if (!report) {
    return {
      generatedAt: null,
      automatedQaVerifiedConcrete: 0,
      needsReviewConcrete: 0,
      automatedQaVerifiedVirtual: 0,
      blockedVirtual: 3600000,
      policy: "Run npm.cmd run answer-keys:verify to create the answer-key QA report.",
    };
  }

  return {
    generatedAt: report.generatedAt,
    automatedQaVerifiedConcrete: report.automatedQaVerifiedConcrete,
    needsReviewConcrete: report.needsReviewConcrete,
    automatedQaVerifiedVirtual: report.automatedQaVerifiedVirtual,
    blockedVirtual: report.blockedVirtual,
    policy: report.policy,
  };
}
