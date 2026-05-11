import type { QuestionSkill } from "@/modules/question-bank/ieltsQuestionBank";
import { getQuestionPublishSummary, readQuestionPublishManifest } from "@/modules/question-bank/questionPublishSystem";

export type QuestionPublishBatchStatus = "READY_TO_PUBLISH" | "BLOCKED";

export type QuestionPublishBatch = {
  batchNumber: number;
  skill: QuestionSkill;
  status: QuestionPublishBatchStatus;
  startIndex: number;
  endIndex: number;
  count: number;
  startQuestionId: string;
  endQuestionId: string;
  gate: string;
};

export type QuestionPublishBatchPlan = {
  generatedAt: string;
  batchSize: number;
  approvalMode: string;
  totalVirtualQuestions: number;
  readyToPublish: number;
  blocked: number;
  audioDeleted: 0;
  readyBatchCount: number;
  blockedBatchCount: number;
  batches: QuestionPublishBatch[];
  firstReadyBatches: QuestionPublishBatch[];
  firstBlockedBatches: QuestionPublishBatch[];
  requiredBeforePublishing: string[];
  outputPath: string;
  warning: string;
};

const DEFAULT_BATCH_SIZE = 10000;
const DEFAULT_BY_SKILL: Record<QuestionSkill, { total: number; published: number; blocked: number }> = {
  reading: { total: 900000, published: 0, blocked: 900000 },
  listening: { total: 900000, published: 0, blocked: 900000 },
  writing: { total: 900000, published: 0, blocked: 900000 },
  speaking: { total: 900000, published: 0, blocked: 900000 },
};

function getPlanPath() {
  const path = require("path") as typeof import("path");
  return path.join(process.cwd(), "data", "question-bank", "question-publish-batch-plan.json");
}

function getListeningAudioVerifiedIds() {
  if (typeof window !== "undefined") return [];
  try {
    const fs = require("fs") as typeof import("fs");
    const path = require("path") as typeof import("path");
    const verificationPath = path.join(process.cwd(), "data", "question-bank", "listening-audio-verification.json");
    if (!fs.existsSync(verificationPath)) return [];
    const report = JSON.parse(fs.readFileSync(verificationPath, "utf8")) as {
      items?: Record<string, { status?: string }>;
    };
    return Object.entries(report.items || {})
      .filter(([, item]) => item.status === "AUTOMATED_QA_VERIFIED")
      .map(([id]) => id)
      .sort();
  } catch {
    return [];
  }
}

function levelForQuestionNumber(n: number) {
  if (n >= 600001) return "VERY_HIGH";
  if (n >= 300001) return "HIGH";
  return "MEDIUM";
}

function questionIdFor(skill: QuestionSkill, n: number) {
  return `${skill.toUpperCase()}_QA_${levelForQuestionNumber(n)}_${String(n).padStart(6, "0")}`;
}

function makeBatches(input: {
  skill: QuestionSkill;
  count: number;
  status: QuestionPublishBatchStatus;
  batchSize: number;
  startOffset: number;
  firstBatchNumber: number;
}): QuestionPublishBatch[] {
  const batches: QuestionPublishBatch[] = [];
  let cursor = 1;
  let batchNumber = input.firstBatchNumber;
  while (cursor <= input.count) {
    const end = Math.min(cursor + input.batchSize - 1, input.count);
    const startIndex = input.startOffset + cursor;
    const endIndex = input.startOffset + end;
    const isReady = input.status === "READY_TO_PUBLISH";
    batches.push({
      batchNumber,
      skill: input.skill,
      status: input.status,
      startIndex,
      endIndex,
      count: end - cursor + 1,
      startQuestionId: questionIdFor(input.skill, startIndex),
      endQuestionId: questionIdFor(input.skill, endIndex),
      gate: isReady
        ? "AI/rule suitability, answer-key QA, and skill publish gate passed. Publish in this 10k batch only after final operational review."
        : "Blocked from student production. Resolve missing audio, non-academic suitability, answer-key QA, or teacher/admin review gate before publishing.",
    });
    cursor = end + 1;
    batchNumber += 1;
  }
  return batches;
}

function makeExplicitIdBatches(input: {
  skill: QuestionSkill;
  ids: string[];
  status: QuestionPublishBatchStatus;
  batchSize: number;
  firstBatchNumber: number;
}): QuestionPublishBatch[] {
  const batches: QuestionPublishBatch[] = [];
  let cursor = 0;
  let batchNumber = input.firstBatchNumber;
  while (cursor < input.ids.length) {
    const slice = input.ids.slice(cursor, cursor + input.batchSize);
    batches.push({
      batchNumber,
      skill: input.skill,
      status: input.status,
      startIndex: cursor + 1,
      endIndex: cursor + slice.length,
      count: slice.length,
      startQuestionId: slice[0],
      endQuestionId: slice[slice.length - 1],
      gate:
        "Listening audio, transcript, checksum, answer key, and automated content-quality QA passed for these concrete IDs. Teacher/admin operational review is still required before high-stakes release.",
    });
    cursor += slice.length;
    batchNumber += 1;
  }
  return batches;
}

export function getQuestionPublishBatchPlan(options: { batchSize?: number } = {}): QuestionPublishBatchPlan {
  const batchSize = Math.max(1, Math.min(options.batchSize || DEFAULT_BATCH_SIZE, DEFAULT_BATCH_SIZE));
  const manifest = readQuestionPublishManifest();
  const publishSummary = getQuestionPublishSummary();
  const bySkill = publishSummary.bySkill || manifest?.virtualUniverse.bySkill || DEFAULT_BY_SKILL;
  const batches: QuestionPublishBatch[] = [];
  let nextBatchNumber = 1;

  (Object.keys(DEFAULT_BY_SKILL) as QuestionSkill[]).forEach((skill) => {
    const stats = bySkill[skill] || DEFAULT_BY_SKILL[skill];
    const listeningVerifiedIds = skill === "listening" ? getListeningAudioVerifiedIds().slice(0, stats.published) : [];
    const ready = skill === "listening" && listeningVerifiedIds.length
      ? makeExplicitIdBatches({
          skill,
          ids: listeningVerifiedIds,
          status: "READY_TO_PUBLISH",
          batchSize,
          firstBatchNumber: nextBatchNumber,
        })
      : makeBatches({
          skill,
          count: stats.published,
          status: "READY_TO_PUBLISH",
          batchSize,
          startOffset: 0,
          firstBatchNumber: nextBatchNumber,
        });
    batches.push(...ready);
    nextBatchNumber += ready.length;

    const blocked = makeBatches({
      skill,
      count: stats.blocked,
      status: "BLOCKED",
      batchSize,
      startOffset: stats.published,
      firstBatchNumber: nextBatchNumber,
    });
    batches.push(...blocked);
    nextBatchNumber += blocked.length;
  });

  const readyBatches = batches.filter((batch) => batch.status === "READY_TO_PUBLISH");
  const blockedBatches = batches.filter((batch) => batch.status === "BLOCKED");
  const readyToPublish = readyBatches.reduce((sum, batch) => sum + batch.count, 0);
  const blocked = blockedBatches.reduce((sum, batch) => sum + batch.count, 0);

  return {
    generatedAt: new Date().toISOString(),
    batchSize,
    approvalMode: manifest?.approvalMode || "not_published",
    totalVirtualQuestions: readyToPublish + blocked,
    readyToPublish,
    blocked,
    audioDeleted: manifest?.audioDeleted || 0,
    readyBatchCount: readyBatches.length,
    blockedBatchCount: blockedBatches.length,
    batches,
    firstReadyBatches: readyBatches.slice(0, 20),
    firstBlockedBatches: blockedBatches.slice(0, 20),
    requiredBeforePublishing: [
      "Process only one 10,000-question batch at a time.",
      "Run Academic IELTS suitability audit.",
      "Run answer-key QA.",
      "For Listening, require real audio, transcript, checksum, metadata, and automated audio QA.",
      "Keep blocked batches hidden from students.",
      "Do not delete any existing audio assets.",
      "Record teacher/admin review before high-stakes production use.",
    ],
    outputPath: getPlanPath(),
    warning:
      "This batch plan controls operational publishing after effective skill gates. Listening ready batches require content-quality verified audio, transcript, checksum, and answer key evidence. It does not claim that every AI/rule-gated item has been manually reviewed by a teacher.",
  };
}

export function writeQuestionPublishBatchPlan(options: { batchSize?: number } = {}) {
  const plan = getQuestionPublishBatchPlan(options);
  const fs = require("fs") as typeof import("fs");
  const path = require("path") as typeof import("path");
  fs.mkdirSync(path.dirname(plan.outputPath), { recursive: true });
  fs.writeFileSync(plan.outputPath, JSON.stringify(plan, null, 2));
  return plan;
}
