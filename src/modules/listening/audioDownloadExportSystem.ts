export type ListeningAudioDownloadSummary = {
  copiedAt: string;
  destination: string;
  audioCount: number;
  qaVerifiedAudioCount: number;
  needsReviewAudioCount: number;
  manifestCopied: boolean;
  verificationCopied: boolean;
  indexCsv: string;
  indexJson: string;
  handoff: string;
  nextRenderQuestionId?: string;
  nextRenderStart?: number | null;
  nextRenderLimit?: number;
  nextRenderCommand?: string;
};

const DEFAULT_DOWNLOAD_ROOT = "D:\\THANH BINH THAI\\IELTS DOWNLOAD";

export function getListeningAudioDownloadRoot() {
  return process.env.IELTS_AUDIO_DOWNLOAD_DIR || DEFAULT_DOWNLOAD_ROOT;
}

export function readLatestListeningAudioDownloadSummary(): ListeningAudioDownloadSummary | null {
  if (typeof window !== "undefined") return null;
  try {
    const fs = require("fs") as typeof import("fs");
    const path = require("path") as typeof import("path");
    const summaryPath = path.join(getListeningAudioDownloadRoot(), "latest-copy-summary.json");
    if (!fs.existsSync(summaryPath)) return null;
    return JSON.parse(fs.readFileSync(summaryPath, "utf8")) as ListeningAudioDownloadSummary;
  } catch {
    return null;
  }
}

export function getListeningAudioDownloadDashboard() {
  const summary = readLatestListeningAudioDownloadSummary();
  return {
    root: getListeningAudioDownloadRoot(),
    latestExport: summary,
    status: summary ? "exported" : "not_exported",
    command: "npm.cmd run audio:export-downloads",
    handoffName: "Tao code tai IELTS audio",
    exactNewChatName: "Tao code tai IELTS audio",
    policy:
      "All audio is preserved. Only QA-verified audio is production-ready; needs-review audio remains available for re-rendering and teacher/admin audit.",
  };
}
