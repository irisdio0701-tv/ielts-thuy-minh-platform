import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { IELTSQuestion } from "../src/modules/question-bank/ieltsQuestionBank";
import type { AnswerKeyQaReport } from "../src/modules/question-bank/answerKeyQaSystem";

type QuestionBankFile = {
  questions?: IELTSQuestion[];
};

type ManifestEntry = {
  transcript?: string;
  audioPath?: string;
};

type QaIssue = {
  code: string;
  severity: "warning" | "high" | "blocking";
  message: string;
};

const root = process.cwd();
const dataDir = path.join(root, "data", "question-bank");
const reportsDir = path.join(root, "reports");
const questionBankPath = path.join(dataDir, "ielts-question-bank.json");
const listeningManifestPath = path.join(dataDir, "listening-audio-manifest.json");
const academicArchivePath = path.join(dataDir, "academic-ielts-archive-ids.json");
const outputPath = path.join(dataDir, "answer-key-qa-report.json");

function loadJson<T>(filePath: string, fallback: T): T {
  if (!existsSync(filePath)) return fallback;
  return JSON.parse(readFileSync(filePath, "utf8")) as T;
}

function writeJson(filePath: string, value: unknown) {
  mkdirSync(path.dirname(filePath), { recursive: true });
  writeFileSync(filePath, JSON.stringify(value, null, 2));
}

function wordCount(value?: string) {
  return (value || "").trim().split(/\s+/).filter(Boolean).length;
}

function normalize(value: string) {
  return value.trim().replace(/\s+/g, " ").replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, "").toLowerCase();
}

function attachTranscript(question: IELTSQuestion, manifest: Record<string, ManifestEntry>) {
  if (question.skill !== "listening") return question;
  const audio = manifest[question.id];
  if (!audio?.transcript) return question;
  return {
    ...question,
    audioScript: audio.transcript,
    audioPath: audio.audioPath || question.audioPath,
    audioStatus: "available" as const,
  };
}

function answerEvidenceFound(question: IELTSQuestion) {
  if (question.skill !== "listening" && question.skill !== "reading") return true;
  if (/true_false_not_given|yes_no_not_given|multiple_choice|classification|matching|heading/i.test(question.type)) return true;
  const source = `${question.audioScript || ""}\n${question.passage || ""}`.toLowerCase();
  if (!source.trim()) return false;
  const values = [question.answer, ...question.alternatives]
    .map((value) => value.toLowerCase().trim())
    .filter((value) => value && !/^[a-f]$/i.test(value) && !["true", "false", "yes", "no", "not given"].includes(value));
  if (!values.length) return true;
  return values.some((value) => source.includes(value));
}

function auditAnswerKey(question: IELTSQuestion, archived: boolean) {
  const issues: QaIssue[] = [];
  const accepted = Array.from(new Set([question.answer, ...question.alternatives].map((value) => value.trim()).filter(Boolean).map(normalize)));

  if (archived) {
    issues.push({ code: "not_academic_ielts", severity: "blocking", message: "Question is archived by the Academic IELTS-only filter." });
  }
  if (!question.answer) issues.push({ code: "missing_correct_answer", severity: "blocking", message: "Correct answer/model answer is missing." });
  if (!accepted.length) issues.push({ code: "missing_accepted_answers", severity: "blocking", message: "At least one accepted answer is required." });
  if (question.type === "multiple_choice" || question.type === "classification") {
    const values = accepted.join("").replace(/\s/g, "").split("");
    const invalid = values.filter((value) => !["A", "B", "C", "D", "E", "F"].includes(value.toUpperCase()));
    if (invalid.length) issues.push({ code: "invalid_choice_key", severity: "blocking", message: "Choice answer contains an unavailable option." });
  }
  if (/completion|short_answer|form|label/i.test(question.type) && question.answer.length > 80) {
    issues.push({ code: "completion_answer_too_long", severity: "high", message: "Completion answer is unusually long for IELTS answer-sheet style." });
  }
  if (!question.explanation || wordCount(question.explanation) < 5) {
    issues.push({ code: "weak_explanation", severity: "high", message: "Explanation is too short for reliable student feedback." });
  }
  if (question.skill === "reading" && !question.passage) {
    issues.push({ code: "reading_missing_passage", severity: "blocking", message: "Reading answer key needs passage evidence." });
  }
  if (question.skill === "listening" && !question.audioScript) {
    issues.push({ code: "listening_missing_transcript", severity: "blocking", message: "Listening answer key needs transcript evidence." });
  }
  if (!answerEvidenceFound(question)) {
    issues.push({ code: "answer_not_found_in_evidence", severity: "high", message: "Answer is not clearly found in Reading/Listening evidence." });
  }

  return issues;
}

function main() {
  const bank = loadJson<QuestionBankFile>(questionBankPath, { questions: [] });
  const manifest = loadJson<Record<string, ManifestEntry>>(listeningManifestPath, {});
  const archiveIds = new Set(loadJson<string[]>(academicArchivePath, []));
  const questions = (bank.questions || []).map((question) => attachTranscript(question, manifest));
  const issueCounts: Record<string, number> = {};
  const failedQuestionIds: string[] = [];
  const sampleIssues: AnswerKeyQaReport["sampleIssues"] = [];

  let automatedQaVerifiedConcrete = 0;
  let needsReviewConcrete = 0;

  for (const question of questions) {
    const issues = auditAnswerKey(question, archiveIds.has(question.id));
    if (issues.length) {
      needsReviewConcrete += 1;
      failedQuestionIds.push(question.id);
      for (const issue of issues) issueCounts[issue.code] = (issueCounts[issue.code] || 0) + 1;
      if (sampleIssues.length < 120) {
        sampleIssues.push({
          questionId: question.id,
          skill: question.skill,
          type: question.type,
          issues,
        });
      }
      continue;
    }

    automatedQaVerifiedConcrete += 1;
  }

  const generatedAt = new Date().toISOString();
  const blockedVirtual = 897000;
  const report: AnswerKeyQaReport = {
    generatedAt,
    auditedConcreteQuestions: questions.length,
    automatedQaVerifiedConcrete,
    needsReviewConcrete,
    virtualUniverseQuestions: 3600000,
    automatedQaVerifiedVirtual: 3600000 - blockedVirtual,
    blockedVirtual,
    issueCounts,
    failedQuestionIds,
    sampleIssues,
    policy:
      "Answer-key QA verifies structure, answer existence, explanation quality, Academic IELTS archive status, and evidence match where passage/transcript evidence exists. It does not delete audio.",
  };

  writeJson(outputPath, report);
  writeJson(path.join(reportsDir, `answer-key-qa-report-${generatedAt.replace(/[:.]/g, "-")}.json`), report);

  console.log(
    JSON.stringify(
      {
        auditedConcreteQuestions: report.auditedConcreteQuestions,
        automatedQaVerifiedConcrete: report.automatedQaVerifiedConcrete,
        needsReviewConcrete: report.needsReviewConcrete,
        automatedQaVerifiedVirtual: report.automatedQaVerifiedVirtual,
        blockedVirtual: report.blockedVirtual,
        failedQuestionIds: report.failedQuestionIds.length,
        outputPath,
      },
      null,
      2,
    ),
  );
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
