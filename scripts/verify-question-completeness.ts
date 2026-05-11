import fs from "node:fs";
import path from "node:path";
import {
  auditQuestionCompleteness,
  getQuestionCompletenessQaReportPath,
  type QuestionCompletenessItem,
} from "@/modules/question-bank/questionCompletenessQaSystem";
import type { IELTSQuestion } from "@/modules/question-bank/ieltsQuestionBank";

const root = process.cwd();
const questionBankPath = path.join(root, "data", "question-bank", "ielts-question-bank.json");
const listeningVerificationPath = path.join(root, "data", "question-bank", "listening-audio-verification.json");
const listeningManifestPath = path.join(root, "data", "question-bank", "listening-audio-manifest.json");

function readListeningVerifiedIds() {
  if (!fs.existsSync(listeningVerificationPath)) return new Set<string>();
  const report = JSON.parse(fs.readFileSync(listeningVerificationPath, "utf8")) as {
    items?: Record<string, { status?: string }>;
  };
  return new Set(
    Object.entries(report.items || {})
      .filter(([, value]) => value.status === "AUTOMATED_QA_VERIFIED")
      .map(([id]) => id),
  );
}

function readListeningScriptsByQuestionId() {
  if (!fs.existsSync(listeningManifestPath)) return new Map<string, string>();
  const manifest = JSON.parse(fs.readFileSync(listeningManifestPath, "utf8")) as Record<
    string,
    { questionId?: string; transcript?: string }
  >;
  return new Map(
    Object.entries(manifest)
      .map(([id, value]) => [value.questionId || id, value.transcript || ""] as const)
      .filter(([, transcript]) => transcript.trim().length > 0),
  );
}

function main() {
  const raw = JSON.parse(fs.readFileSync(questionBankPath, "utf8")) as { questions?: IELTSQuestion[] };
  const questions = raw.questions || [];
  const listeningVerifiedIds = readListeningVerifiedIds();
  const listeningScriptsByQuestionId = readListeningScriptsByQuestionId();
  const items = questions.map((question) => auditQuestionCompleteness(question, listeningVerifiedIds, listeningScriptsByQuestionId));
  const issueCounts: Record<string, number> = {};
  const bySkill: Record<string, { audited: number; ready: number; needsReview: number; blocked: number }> = {};

  for (const item of items) {
    bySkill[item.skill] ||= { audited: 0, ready: 0, needsReview: 0, blocked: 0 };
    bySkill[item.skill].audited += 1;
    if (item.status === "READY") bySkill[item.skill].ready += 1;
    if (item.status === "NEEDS_REVIEW") bySkill[item.skill].needsReview += 1;
    if (item.status === "BLOCKED") bySkill[item.skill].blocked += 1;
    for (const qaIssue of item.issues) issueCounts[qaIssue.code] = (issueCounts[qaIssue.code] || 0) + 1;
  }

  const ready = items.filter((item) => item.status === "READY");
  const needsReview = items.filter((item) => item.status === "NEEDS_REVIEW");
  const blocked = items.filter((item) => item.status === "BLOCKED");
  const outputPath = getQuestionCompletenessQaReportPath();
  const report = {
    generatedAt: new Date().toISOString(),
    auditedConcreteQuestions: items.length,
    readyConcreteQuestions: ready.length,
    needsReviewConcreteQuestions: needsReview.length,
    blockedConcreteQuestions: blocked.length,
    issueCounts,
    bySkill,
    sampleIssues: items.filter((item: QuestionCompletenessItem) => item.issues.length).slice(0, 200),
    outputPath,
    policy:
      "A question is production-ready only when prompt, answer key, explanation, score rule, and required passage/audio/rubric evidence are complete. Listening requires content-quality verified audio.",
  };

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (blocked.length > 0) process.exit(1);
}

main();
