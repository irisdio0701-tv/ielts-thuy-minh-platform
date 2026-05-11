import fs from "node:fs";
import path from "node:path";

export type TheIeltsListeningTestMediaItem = {
  mediaId: string;
  sourcePath: string;
  fileName: string;
  cleanTitle: string;
  skill: "listening" | "reading" | "writing" | "speaking";
  reason: string;
  extension: string;
  sizeBytes: number;
  durationSeconds: number | null;
  checksum: string;
  studentAudioPath: string | null;
};

export type TheIeltsListeningTestReport = {
  generatedAt: string;
  sourceFolder: string;
  outputFolder: string;
  mirrorFolder: string;
  scannedAudio: number;
  processedAudio: number;
  importedQuestions: number;
  bySkill: Record<string, { media: number; questions: number }>;
  skipped: Array<{ mediaId: string; fileName: string; reason: string }>;
  failed: Array<{ mediaId: string; fileName: string; error: string }>;
  policy: string;
};

function importRoot() {
  return path.join(process.cwd(), "data", "imports", "the-ielts-listening-test");
}

export function readTheIeltsListeningTestMediaIndex() {
  const filePath = path.join(importRoot(), "media-index.json");
  if (!fs.existsSync(filePath)) {
    return {
      generatedAt: null,
      sourceFolder: "D:\\THANH BINH THAI\\IELTS DOWNLOAD\\youtube-audio\\TheIELTSListeningTest",
      totalAudio: 0,
      bySkill: { listening: 0, reading: 0, writing: 0, speaking: 0 },
      policy: "Run npm.cmd run import:the-ielts-listening-test -- --scan-only to create the media index.",
      items: [] as TheIeltsListeningTestMediaItem[],
    };
  }
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as {
    generatedAt: string;
    sourceFolder: string;
    totalAudio: number;
    bySkill: Record<string, number>;
    policy: string;
    items: TheIeltsListeningTestMediaItem[];
  };
}

export function readTheIeltsListeningTestReport(): TheIeltsListeningTestReport | null {
  const filePath = path.join(importRoot(), "import-report.json");
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as TheIeltsListeningTestReport;
}

export function readTheIeltsListeningTestQuestionBank() {
  const filePath = path.join(importRoot(), "imported-question-bank.json");
  if (!fs.existsSync(filePath)) return { generatedAt: null, totalQuestions: 0, questions: [] as Array<{ id: string; skill: string; typeLabel: string; question: string }> };
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as {
    generatedAt: string;
    totalQuestions: number;
    questions: Array<{ id: string; skill: string; typeLabel: string; question: string }>;
  };
}

export function getTheIeltsListeningTestMediaById(mediaId: string) {
  const index = readTheIeltsListeningTestMediaIndex();
  const item = index.items.find((entry) => entry.mediaId === mediaId);
  if (!item) return null;
  const sourceRoot = path.resolve(index.sourceFolder);
  const resolved = path.resolve(item.sourcePath);
  if (!resolved.startsWith(sourceRoot)) return null;
  if (!fs.existsSync(resolved)) return null;
  return item;
}

export function getTheIeltsListeningTestImportSummary() {
  const index = readTheIeltsListeningTestMediaIndex();
  const report = readTheIeltsListeningTestReport();
  const bank = readTheIeltsListeningTestQuestionBank();
  const questionSetDir = path.join(importRoot(), "question-sets");
  const processedMedia = fs.existsSync(questionSetDir)
    ? fs.readdirSync(questionSetDir).filter((file) => file.endsWith(".json")).length
    : 0;
  const bySkillQuestions = bank.questions.reduce<Record<string, number>>((acc, item) => {
    acc[item.skill] = (acc[item.skill] || 0) + 1;
    return acc;
  }, {});
  return {
    index,
    report,
    bank,
    bySkillQuestions,
    readyMedia: processedMedia,
    importedQuestions: bank.totalQuestions || bank.questions.length,
    pendingMedia: Math.max(0, index.totalAudio - processedMedia - (report?.skipped.length || 0) - (report?.failed.length || 0)),
  };
}
