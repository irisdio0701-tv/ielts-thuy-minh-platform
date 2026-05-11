import fs from "node:fs";
import path from "node:path";

type Question = {
  id: string;
  skill: string;
};

type ManifestEntry = {
  questionId: string;
  audioPath: string;
  transcript?: string;
  checksum?: string;
  durationSeconds?: number | null;
  renderedAt?: string;
};

const root = process.cwd();
const questionBankPath = path.join(root, "data", "question-bank", "ielts-question-bank.json");
const manifestPath = path.join(root, "data", "question-bank", "listening-audio-manifest.json");
const missingPath = path.join(root, "data", "question-bank", "listening-audio-missing-ids.json");
const reportPath = path.join(root, "reports", "listening-audio-coverage-report.json");

function readJson<T>(filePath: string, fallback: T): T {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
}

const raw = readJson<{ questions?: Question[] }>(questionBankPath, { questions: [] });
const listeningQuestions = (raw.questions || []).filter((item) => item.skill === "listening");
const manifest = readJson<Record<string, ManifestEntry>>(manifestPath, {});
const missing: string[] = [];
const invalidAudioFiles: Array<{ questionId: string; audioPath: string; reason: string }> = [];
const ready: string[] = [];

for (const question of listeningQuestions) {
  const entry = manifest[question.id];
  if (!entry?.audioPath) {
    missing.push(question.id);
    continue;
  }

  const publicPath = entry.audioPath.replace(/^\/+/, "");
  const filePath = path.join(root, "public", publicPath.replace(/^generated\//, "generated/"));
  const resolvedPath = entry.audioPath.startsWith("/generated/")
    ? path.join(root, "public", entry.audioPath.slice(1))
    : filePath;

  if (!fs.existsSync(resolvedPath)) {
    invalidAudioFiles.push({ questionId: question.id, audioPath: entry.audioPath, reason: "missing_mp3_file" });
    missing.push(question.id);
    continue;
  }

  const size = fs.statSync(resolvedPath).size;
  if (size <= 0) {
    invalidAudioFiles.push({ questionId: question.id, audioPath: entry.audioPath, reason: "empty_mp3_file" });
    missing.push(question.id);
    continue;
  }

  ready.push(question.id);
}

const report = {
  generatedAt: new Date().toISOString(),
  concreteListeningQuestions: listeningQuestions.length,
  manifestEntries: Object.keys(manifest).length,
  readyAudioCount: ready.length,
  missingAudioCount: missing.length,
  invalidAudioFileCount: invalidAudioFiles.length,
  readySample: ready.slice(0, 20),
  missingSample: missing.slice(0, 50),
  invalidAudioFiles: invalidAudioFiles.slice(0, 100),
  gate: "STRICT_LISTENING_AUDIO_GATE hides missing audio from practice pages.",
};

fs.mkdirSync(path.dirname(missingPath), { recursive: true });
fs.mkdirSync(path.dirname(reportPath), { recursive: true });
fs.writeFileSync(missingPath, JSON.stringify(missing, null, 2));
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

console.log(JSON.stringify(report, null, 2));
