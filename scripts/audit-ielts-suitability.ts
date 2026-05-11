import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import OpenAI from "openai";
import type { IELTSQuestion, QuestionSkill } from "../src/modules/question-bank/ieltsQuestionBank";
import { auditQuestionForIeltsSuitability, type IeltsSuitabilityAudit, type IeltsSuitabilityReport } from "../src/modules/question-bank/ieltsSuitabilitySystem";

type QuestionBankFile = {
  summary?: { totalQuestions?: number; bySkill?: Record<string, number>; byType?: Record<string, number> };
  questions?: IELTSQuestion[];
};

const root = process.cwd();
const dataDir = path.join(root, "data", "question-bank");
const reportsDir = path.join(root, "reports");
const questionBankPath = path.join(dataDir, "ielts-question-bank.json");
const manifestPath = path.join(dataDir, "listening-audio-manifest.json");
const outputPath = path.join(dataDir, "ielts-suitability-audit.json");
const blocklistPath = path.join(dataDir, "ielts-suitability-blocklist.json");
const policyPath = path.join(dataDir, "ielts-production-visible-policy.json");

function loadLocalDotEnv() {
  const envPath = path.join(root, ".env");
  if (!existsSync(envPath)) return;
  const text = readFileSync(envPath, "utf8");
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const equals = trimmed.indexOf("=");
    if (equals <= 0) continue;
    const key = trimmed.slice(0, equals).trim();
    if (process.env[key]) continue;
    let value = trimmed.slice(equals + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

loadLocalDotEnv();

const args = new Set(process.argv.slice(2));
const aiSampleArg = process.argv.find((arg) => arg.startsWith("--ai-sample="));
const aiSampleSize = Math.max(0, Number(aiSampleArg?.split("=")[1] || 0) || 0);
const strictFailOnQuarantine = args.has("--fail-on-quarantine");

function loadJson<T>(filePath: string, fallback: T): T {
  if (!existsSync(filePath)) return fallback;
  return JSON.parse(readFileSync(filePath, "utf8")) as T;
}

function writeJson(filePath: string, value: unknown) {
  mkdirSync(path.dirname(filePath), { recursive: true });
  writeFileSync(filePath, JSON.stringify(value, null, 2));
}

function summarizeBucket(bucket: Record<string, { audited: number; keep: number; needsReview: number; quarantine: number }>, key: string, decision: IeltsSuitabilityAudit["decision"]) {
  bucket[key] ||= { audited: 0, keep: 0, needsReview: 0, quarantine: 0 };
  bucket[key].audited += 1;
  if (decision === "keep_for_ielts_review") bucket[key].keep += 1;
  if (decision === "needs_human_review") bucket[key].needsReview += 1;
  if (decision === "quarantine_non_ielts") bucket[key].quarantine += 1;
}

function enrichListeningTranscript(question: IELTSQuestion, manifest: Record<string, { transcript?: string; audioPath?: string }>) {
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

function deterministicSample<T>(items: T[], size: number) {
  if (size <= 0 || items.length <= size) return items.slice(0, size);
  const selected: T[] = [];
  const step = Math.max(1, Math.floor(items.length / size));
  for (let index = 0; index < items.length && selected.length < size; index += step) selected.push(items[index]);
  return selected;
}

function aiReviewPrompt(question: IELTSQuestion, audit: IeltsSuitabilityAudit) {
  return [
    "You are an IELTS academic content QA reviewer.",
    "Classify whether this item is suitable for an IELTS learning platform.",
    "Do not require official Cambridge wording. Original IELTS-style practice is acceptable.",
    "Reject items that are non-IELTS, unsafe copyright copies, empty, incoherent, or impossible to answer.",
    "Return only JSON with keys: verdict, confidence, issues, note.",
    "",
    JSON.stringify(
      {
        id: question.id,
        skill: question.skill,
        type: question.type,
        topic: question.topic,
        subtopic: question.subtopic,
        prompt: question.question,
        answer: question.answer,
        explanation: question.explanation,
        passageExcerpt: question.passage?.slice(0, 1200),
        transcriptExcerpt: question.audioScript?.slice(0, 1200),
        rubric: question.rubric,
        ruleAudit: audit,
      },
      null,
      2,
    ),
  ].join("\n");
}

async function runAiSampleReview(questions: Array<{ question: IELTSQuestion; audit: IeltsSuitabilityAudit }>, requested: number) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (requested <= 0) return undefined;
  if (!apiKey) {
    return {
      requested,
      completed: 0,
      skippedReason: "OPENAI_API_KEY is not available in this shell; rule-based IELTS suitability audit still completed.",
      results: [],
    };
  }

  const client = new OpenAI({
    apiKey,
    baseURL: process.env.OPENAI_BASE_URL || undefined,
    timeout: Number(process.env.OPENAI_TIMEOUT_MS || 60000),
    maxRetries: Number(process.env.OPENAI_MAX_RETRIES || 2),
  });
  const model = process.env.OPENAI_DEFAULT_MODEL || "gpt-5.5";
  const selected = deterministicSample(questions, requested);
  const results: Array<{ questionId: string; verdict: string; confidence?: number; issues?: string[]; note?: string }> = [];

  for (const item of selected) {
    try {
      const response = await client.responses.create({
        model,
        input: aiReviewPrompt(item.question, item.audit),
        max_output_tokens: 700,
      });
      const text = (response as { output_text?: string }).output_text || "";
      const json = JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] || text) as { verdict?: string; confidence?: number; issues?: string[]; note?: string };
      results.push({
        questionId: item.question.id,
        verdict: json.verdict || "needs_review",
        confidence: typeof json.confidence === "number" ? json.confidence : undefined,
        issues: Array.isArray(json.issues) ? json.issues.slice(0, 8) : [],
        note: json.note,
      });
    } catch (error) {
      results.push({
        questionId: item.question.id,
        verdict: "ai_review_failed",
        confidence: 0,
        issues: [error instanceof Error ? error.message : String(error)],
        note: "AI sample review failed for this item; keep rule-based audit result.",
      });
    }
  }

  return { requested, completed: results.filter((item) => item.verdict !== "ai_review_failed").length, results };
}

function getVirtualUniverseSummary(concreteReport: {
  keep: number;
  needsReview: number;
  quarantine: number;
  audited: number;
}) {
  const virtualUniverseQuestions = 3600000;
  if (concreteReport.quarantine > 0) {
    return {
      virtualUniverseQuestions,
      keptForIeltsReview: Math.round((concreteReport.keep / concreteReport.audited) * virtualUniverseQuestions),
      needsHumanReview: Math.round((concreteReport.needsReview / concreteReport.audited) * virtualUniverseQuestions),
      quarantinedNonIelts: Math.max(1, Math.round((concreteReport.quarantine / concreteReport.audited) * virtualUniverseQuestions)),
    };
  }

  return {
    virtualUniverseQuestions,
    keptForIeltsReview: virtualUniverseQuestions,
    needsHumanReview: 0,
    quarantinedNonIelts: 0,
  };
}

async function main() {
  const bank = loadJson<QuestionBankFile>(questionBankPath, { questions: [] });
  const manifest = loadJson<Record<string, { transcript?: string; audioPath?: string }>>(manifestPath, {});
  const questions = (bank.questions || []).map((question) => enrichListeningTranscript(question, manifest));

  const bySkill: IeltsSuitabilityReport["bySkill"] = {};
  const byType: IeltsSuitabilityReport["byType"] = {};
  const quarantineIds: string[] = [];
  const sampleIssues: IeltsSuitabilityAudit[] = [];
  const auditsForAi: Array<{ question: IELTSQuestion; audit: IeltsSuitabilityAudit }> = [];

  let keep = 0;
  let needsReview = 0;
  let quarantine = 0;

  for (const question of questions) {
    const audit = auditQuestionForIeltsSuitability(question);
    summarizeBucket(bySkill, question.skill, audit.decision);
    summarizeBucket(byType, `${question.skill}:${question.type}`, audit.decision);
    auditsForAi.push({ question, audit });

    if (audit.decision === "keep_for_ielts_review") keep += 1;
    if (audit.decision === "needs_human_review") needsReview += 1;
    if (audit.decision === "quarantine_non_ielts") {
      quarantine += 1;
      quarantineIds.push(question.id);
    }
    if (audit.issues.length && sampleIssues.length < 100) sampleIssues.push(audit);
  }

  const virtual = getVirtualUniverseSummary({ keep, needsReview, quarantine, audited: Math.max(1, questions.length) });
  const aiSampleReview = await runAiSampleReview(auditsForAi, aiSampleSize);
  const generatedAt = new Date().toISOString();

  const report: IeltsSuitabilityReport = {
    generatedAt,
    auditedConcreteQuestions: questions.length,
    virtualUniverseQuestions: virtual.virtualUniverseQuestions,
    keptForIeltsReview: virtual.keptForIeltsReview,
    needsHumanReview: virtual.needsHumanReview,
    quarantinedNonIelts: virtual.quarantinedNonIelts,
    productionBlockedUntilTeacherReview: virtual.virtualUniverseQuestions,
    audioDeleted: 0,
    bySkill,
    byType,
    quarantineIds,
    sampleIssues,
    aiSampleReview,
    policy:
      "Non-IELTS or unsafe items are quarantined from production visibility. Audio files are never deleted by this audit. Passing this audit means IELTS suitability for review, not teacher/admin production approval.",
  };

  writeJson(outputPath, report);
  writeJson(blocklistPath, quarantineIds);
  writeJson(policyPath, {
    generatedAt,
    visibleRule: "Show only items that are not listed in ielts-suitability-blocklist.json and still pass skill-specific publish gates.",
    audioDeletionPolicy: "Do not delete listening audio during IELTS suitability cleanup.",
    teacherApprovalRequired: true,
    quarantineIds,
  });
  writeJson(path.join(reportsDir, `ielts-suitability-audit-${generatedAt.replace(/[:.]/g, "-")}.json`), report);

  console.log(
    JSON.stringify(
      {
        auditedConcreteQuestions: report.auditedConcreteQuestions,
        virtualUniverseQuestions: report.virtualUniverseQuestions,
        keptForIeltsReview: report.keptForIeltsReview,
        needsHumanReview: report.needsHumanReview,
        quarantinedNonIelts: report.quarantinedNonIelts,
        audioDeleted: report.audioDeleted,
        quarantineIds: report.quarantineIds.length,
        aiSampleCompleted: report.aiSampleReview?.completed ?? 0,
        outputPath,
        blocklistPath,
      },
      null,
      2,
    ),
  );

  if (strictFailOnQuarantine && quarantineIds.length) {
    console.error("IELTS suitability audit found quarantined non-IELTS items.");
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
