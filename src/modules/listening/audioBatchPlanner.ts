type PublishManifest = {
  generatedAt: string;
  audioDeleted: 0;
  virtualUniverse: {
    bySkill: {
      listening?: {
        total: number;
        published: number;
        blocked: number;
      };
    };
  };
};

type ListeningAudioManifestEntry = {
  questionId: string;
  audioPath: string;
  renderedAt?: string;
};

export type ListeningAudioMissingRange = {
  startNumber: number;
  endNumber: number;
  count: number;
  startQuestionId: string;
  endQuestionId: string;
};

export type ListeningAudioRenderBatch = ListeningAudioMissingRange & {
  batchNumber: number;
  estimatedTranscriptCharacters: number;
  estimatedAudioMinutes: number;
  status: "PLANNED";
  productionGate: string;
};

export type ListeningAudioBatchPlan = {
  generatedAt: string;
  batchSize: number;
  totalVirtualListeningQuestions: number;
  existingAudioCount: number;
  alreadyPublishedWithAudio: number;
  blockedUntilRealAudio: number;
  audioDeleted: 0;
  missingRanges: ListeningAudioMissingRange[];
  batchCount: number;
  batches: ListeningAudioRenderBatch[];
  firstTenBatches: ListeningAudioRenderBatch[];
  estimatedTranscriptCharacters: number;
  estimatedAudioMinutes: number;
  requiredBeforePublish: string[];
  renderSafetyRules: string[];
  outputPath: string;
  source: {
    publishManifestGeneratedAt: string | null;
    audioManifestPath: string;
    publishManifestPath: string;
  };
};

const VIRTUAL_LISTENING_TOTAL = 900000;
const DEFAULT_BATCH_SIZE = 10000;
const ESTIMATED_TRANSCRIPT_CHARACTERS_PER_AUDIO = 760;
const ESTIMATED_AUDIO_MINUTES_PER_ITEM = 0.6;

function serverOnly() {
  return typeof window === "undefined";
}

function paths() {
  const path = require("path") as typeof import("path");
  const root = process.cwd();
  return {
    root,
    audioManifestPath: path.join(root, "data", "question-bank", "listening-audio-manifest.json"),
    publishManifestPath: path.join(root, "data", "question-bank", "question-publish-manifest.json"),
    planPath: path.join(root, "data", "question-bank", "listening-audio-batch-plan.json"),
  };
}

function readJson<T>(filePath: string, fallback: T): T {
  if (!serverOnly()) return fallback;
  try {
    const fs = require("fs") as typeof import("fs");
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
  } catch {
    return fallback;
  }
}

function levelForQuestionNumber(n: number) {
  if (n >= 600001) return "VERY_HIGH";
  if (n >= 300001) return "HIGH";
  return "MEDIUM";
}

function questionIdForNumber(n: number) {
  return `LISTENING_QA_${levelForQuestionNumber(n)}_${String(n).padStart(6, "0")}`;
}

function questionNumberFromId(questionId: string) {
  const match = questionId.match(/_(\d{6})$/);
  if (!match) return null;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : null;
}

function getExistingAudioNumbers(manifest: Record<string, ListeningAudioManifestEntry>) {
  const existing = new Set<number>();
  for (const entry of Object.values(manifest)) {
    const n = questionNumberFromId(entry.questionId);
    if (n && n <= VIRTUAL_LISTENING_TOTAL) existing.add(n);
  }
  return existing;
}

function buildMissingRanges(existing: Set<number>, total: number): ListeningAudioMissingRange[] {
  const ranges: ListeningAudioMissingRange[] = [];
  let start: number | null = null;
  let previous = 0;

  for (let n = 1; n <= total; n += 1) {
    const missing = !existing.has(n);
    if (missing && start === null) start = n;
    if ((!missing || n === total) && start !== null) {
      const end = missing && n === total ? n : previous;
      ranges.push({
        startNumber: start,
        endNumber: end,
        count: end - start + 1,
        startQuestionId: questionIdForNumber(start),
        endQuestionId: questionIdForNumber(end),
      });
      start = null;
    }
    previous = n;
  }

  return ranges;
}

function splitIntoBatches(ranges: ListeningAudioMissingRange[], batchSize: number): ListeningAudioRenderBatch[] {
  const batches: ListeningAudioRenderBatch[] = [];
  let batchNumber = 1;

  for (const range of ranges) {
    let cursor = range.startNumber;
    while (cursor <= range.endNumber) {
      const end = Math.min(cursor + batchSize - 1, range.endNumber);
      const count = end - cursor + 1;
      batches.push({
        batchNumber,
        startNumber: cursor,
        endNumber: end,
        count,
        startQuestionId: questionIdForNumber(cursor),
        endQuestionId: questionIdForNumber(end),
        estimatedTranscriptCharacters: count * ESTIMATED_TRANSCRIPT_CHARACTERS_PER_AUDIO,
        estimatedAudioMinutes: Math.round(count * ESTIMATED_AUDIO_MINUTES_PER_ITEM),
        status: "PLANNED",
        productionGate: "Render real OpenAI TTS audio, extract metadata, verify transcript and answer key, then teacher/admin approve before publish.",
      });
      batchNumber += 1;
      cursor = end + 1;
    }
  }

  return batches;
}

export function getListeningAudioBatchPlan(options: { batchSize?: number } = {}): ListeningAudioBatchPlan {
  const resolvedPaths = paths();
  const batchSize = Math.max(1, Math.min(options.batchSize || DEFAULT_BATCH_SIZE, 10000));
  const audioManifest = readJson<Record<string, ListeningAudioManifestEntry>>(resolvedPaths.audioManifestPath, {});
  const publishManifest = readJson<PublishManifest | null>(resolvedPaths.publishManifestPath, null);
  const listeningPublishSummary = publishManifest?.virtualUniverse.bySkill.listening;
  const totalVirtualListeningQuestions = listeningPublishSummary?.total || VIRTUAL_LISTENING_TOTAL;
  const existingAudioNumbers = getExistingAudioNumbers(audioManifest);
  const missingRanges = buildMissingRanges(existingAudioNumbers, totalVirtualListeningQuestions);
  const batches = splitIntoBatches(missingRanges, batchSize);
  const blockedUntilRealAudio = Math.max(0, totalVirtualListeningQuestions - existingAudioNumbers.size);

  return {
    generatedAt: new Date().toISOString(),
    batchSize,
    totalVirtualListeningQuestions,
    existingAudioCount: existingAudioNumbers.size,
    alreadyPublishedWithAudio: listeningPublishSummary?.published || existingAudioNumbers.size,
    blockedUntilRealAudio,
    audioDeleted: 0,
    missingRanges,
    batchCount: batches.length,
    batches,
    firstTenBatches: batches.slice(0, 10),
    estimatedTranscriptCharacters: batches.reduce((sum, batch) => sum + batch.estimatedTranscriptCharacters, 0),
    estimatedAudioMinutes: batches.reduce((sum, batch) => sum + batch.estimatedAudioMinutes, 0),
    requiredBeforePublish: [
      "Generate original IELTS/PTE-style transcript.",
      "Render real licensed TTS audio.",
      "Extract duration, bitrate, size, MIME type, and checksum.",
      "Store audio metadata in manifest/database.",
      "Verify answer key and transcript evidence.",
      "Run automated audio QA.",
      "Teacher/admin preview and approve.",
      "Publish only after audio, transcript, and answer key are verified.",
    ],
    renderSafetyRules: [
      "Do not generate silent or fake production audio.",
      "Do not clone real people or copyrighted voices.",
      "Do not delete existing audio when filtering questions.",
      "Use small batches first to control OpenAI cost and rate limits.",
      "Keep blocked Listening questions hidden from students until real audio exists.",
    ],
    outputPath: resolvedPaths.planPath,
    source: {
      publishManifestGeneratedAt: publishManifest?.generatedAt || null,
      audioManifestPath: resolvedPaths.audioManifestPath,
      publishManifestPath: resolvedPaths.publishManifestPath,
    },
  };
}

export function writeListeningAudioBatchPlan(options: { batchSize?: number } = {}) {
  const plan = getListeningAudioBatchPlan(options);
  const fs = require("fs") as typeof import("fs");
  const path = require("path") as typeof import("path");
  fs.mkdirSync(path.dirname(plan.outputPath), { recursive: true });
  fs.writeFileSync(plan.outputPath, JSON.stringify(plan, null, 2));
  return plan;
}
