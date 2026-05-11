import fs from "node:fs";
import path from "node:path";

export type YoutubeVideoImportItem = {
  mediaId: string;
  sourceFolder: string;
  collection: string;
  cleanTitle: string;
  skill: "listening" | "reading" | "writing" | "speaking";
  reason: string;
  transcriptionCandidatePath: string | null;
  transcriptionCandidateReason: string;
  files: Array<{ fileName: string; sizeBytes: number; durationSeconds: number | null }>;
};

function importRoot() {
  return path.join(process.cwd(), "data", "imports", "youtube-video-ielts-pack");
}

export function readYoutubeVideoIeltsMediaIndex() {
  const filePath = path.join(importRoot(), "media-index.json");
  if (!fs.existsSync(filePath)) {
    return {
      generatedAt: null,
      sourceFolders: [] as string[],
      scannedFiles: 0,
      groupedMedia: 0,
      bySkill: { listening: 0, reading: 0, writing: 0, speaking: 0 },
      policy: "Run npm.cmd run import:youtube-video-ielts:scan to create the index.",
      items: [] as YoutubeVideoImportItem[],
    };
  }
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as {
    generatedAt: string;
    sourceFolders: string[];
    scannedFiles: number;
    groupedMedia: number;
    bySkill: Record<string, number>;
    policy: string;
    items: YoutubeVideoImportItem[];
  };
}

export function readYoutubeVideoIeltsReport() {
  const filePath = path.join(importRoot(), "import-report.json");
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as {
    generatedAt: string;
    processedMedia: number;
    importedQuestions: number;
    bySkill: Record<string, { media: number; questions: number }>;
    skipped: Array<{ mediaId: string; title: string; reason: string }>;
    failed: Array<{ mediaId: string; title: string; error: string }>;
  };
}

export function readYoutubeVideoIeltsQuestionBank() {
  const filePath = path.join(importRoot(), "imported-question-bank.json");
  if (!fs.existsSync(filePath)) return { generatedAt: null, totalQuestions: 0, questions: [] as Array<{ id: string; skill: string; typeLabel: string; question: string }> };
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as {
    generatedAt: string;
    totalQuestions: number;
    questions: Array<{ id: string; skill: string; typeLabel: string; question: string }>;
  };
}

export function getYoutubeVideoIeltsImportSummary() {
  const index = readYoutubeVideoIeltsMediaIndex();
  const report = readYoutubeVideoIeltsReport();
  const bank = readYoutubeVideoIeltsQuestionBank();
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
    processedMedia,
    bySkillQuestions,
    importedQuestions: bank.totalQuestions || bank.questions.length,
    pendingMedia: Math.max(0, index.groupedMedia - processedMedia - (report?.failed.length || 0)),
  };
}
