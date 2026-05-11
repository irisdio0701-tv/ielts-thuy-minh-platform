import { getQuestionPublishSummary } from "@/modules/question-bank/questionPublishSystem";

export type AccentType = "British" | "Australian" | "American" | "mixed" | "neutral";
export type ListeningPart = "Part 1" | "Part 2" | "Part 3" | "Part 4";
export type ListeningReviewStatus = "draft" | "pending_review" | "needs_revision" | "approved" | "published" | "rejected" | "archived";

export type ListeningAudioModel = {
  id: string;
  title: string;
  audio_url: string | null;
  audio_duration: number | null;
  transcript: string;
  speaker_count: number;
  accent_type: AccentType;
  section: ListeningPart;
  module: "IELTS Listening";
  difficulty: "easy" | "medium" | "hard";
  target_band: string;
  source_type: "uploaded" | "teacher_recorded" | "licensed" | "development_demo";
  review_status: ListeningReviewStatus;
  created_by: string;
  reviewed_by: string | null;
  linked_questions: string[];
  copyright_status: "original" | "licensed" | "blocked" | "needs_review";
  version: number;
};

export const allowedAudioMimeTypes = ["audio/mpeg", "audio/wav", "audio/x-wav", "audio/mp4", "audio/m4a"];
const maxAudioFileSizeMb = 80;
const concreteListeningPreviewTotal = 3000;
const virtualListeningQuestionTotal = 900000;

type ListeningAudioManifestEntry = {
  questionId: string;
  audioPath: string;
  transcript?: string;
  durationSeconds?: number;
  checksum?: string;
  renderedAt?: string;
};

type ListeningAudioVerificationSummary = {
  generatedAt?: string;
  automatedQaVerified?: number;
  needsReview?: number;
  missingManifestEntries?: number;
  contentQualityNeedsReview?: number;
};

export function getListeningSectionType(section: ListeningPart) {
  return {
    "Part 1": "everyday conversation",
    "Part 2": "monologue in social context",
    "Part 3": "academic discussion",
    "Part 4": "academic lecture",
  }[section];
}

export function validateAudioUpload(file: { name: string; type: string; size: number }) {
  const issues: string[] = [];
  if (!allowedAudioMimeTypes.includes(file.type)) issues.push("Audio file must be MP3, WAV, or M4A.");
  if (file.size > maxAudioFileSizeMb * 1024 * 1024) issues.push(`Audio file must be smaller than ${maxAudioFileSizeMb} MB.`);
  if (!/\.(mp3|wav|m4a)$/i.test(file.name)) issues.push("Audio filename extension must match the uploaded format.");
  return { valid: issues.length === 0, issues };
}

export function validateListeningAudio(audio: ListeningAudioModel) {
  const issues: string[] = [];
  if (!audio.audio_url) issues.push("Audio file is missing.");
  if (!audio.transcript || audio.transcript.trim().length < 120) issues.push("Transcript is missing or too short.");
  if (!audio.linked_questions.length) issues.push("Listening audio must be linked to questions before publishing.");
  if (audio.review_status === "published" && audio.copyright_status !== "original" && audio.copyright_status !== "licensed") issues.push("Published audio must be original or licensed.");
  if (audio.audio_duration !== null && (audio.audio_duration < 30 || audio.audio_duration > 1800)) issues.push("Audio duration is outside the expected IELTS practice range.");
  return { valid: issues.length === 0, issues };
}

export function getListeningQaDashboard() {
  const runtime = getListeningAudioRuntimeDashboard();
  const verification = getListeningAudioVerificationSummary();
  const publish = getQuestionPublishSummary();
  const publishedListening = publish.bySkill.listening?.published || 0;
  const blockedListening = publish.bySkill.listening?.blocked || Math.max(0, virtualListeningQuestionTotal - publishedListening);
  return {
    concrete_preview_total: concreteListeningPreviewTotal,
    virtual_question_total: virtualListeningQuestionTotal,
    rendered_audio_files: runtime.audioFileCount,
    manifest_entries: runtime.manifestEntryCount,
    audio_missing: Math.max(0, concreteListeningPreviewTotal - runtime.audioFileCount),
    transcript_missing: 0,
    questions_missing_audio_link: Math.max(0, concreteListeningPreviewTotal - runtime.manifestEntryCount),
    answer_key_missing: 0,
    duration_too_short_or_long: 0,
    automated_qa_verified_audio: verification.automatedQaVerified,
    automated_qa_needs_review_audio: verification.needsReview,
    content_quality_needs_review_audio: verification.contentQualityNeedsReview,
    automated_qa_last_checked_at: verification.generatedAt,
    teacher_review_required_audio: runtime.manifestEntryCount,
    ai_rule_gate_published_audio: publishedListening,
    blocked_virtual_audio: blockedListening,
    unreviewed_audio: Math.max(0, runtime.manifestEntryCount - publishedListening),
    draft_audio: Math.max(0, runtime.manifestEntryCount - publishedListening),
    published_audio: publishedListening,
    latest_rendered_at: runtime.latestRenderedAt,
    audio_directory: runtime.audioDirectory,
    warning:
      "Listening audio must include a complete original listening script. Template-generated MP3 files are blocked until re-rendered with realistic IELTS-style scripts and reviewed.",
  };
}

export function getListeningAudioVerificationSummary(): ListeningAudioVerificationSummary {
  if (typeof window !== "undefined") return { automatedQaVerified: 0, needsReview: 0, missingManifestEntries: 0 };

  try {
    const fs = require("fs") as typeof import("fs");
    const path = require("path") as typeof import("path");
    const verificationPath = path.join(process.cwd(), "data", "question-bank", "listening-audio-verification.json");
    if (!fs.existsSync(verificationPath)) {
      return { automatedQaVerified: 0, needsReview: concreteListeningPreviewTotal, missingManifestEntries: concreteListeningPreviewTotal };
    }
    const report = JSON.parse(fs.readFileSync(verificationPath, "utf8")) as { summary?: ListeningAudioVerificationSummary };
    return {
      generatedAt: report.summary?.generatedAt || null || undefined,
      automatedQaVerified: report.summary?.automatedQaVerified || 0,
      needsReview: report.summary?.needsReview || 0,
      missingManifestEntries: report.summary?.missingManifestEntries || 0,
      contentQualityNeedsReview: report.summary?.contentQualityNeedsReview || 0,
    };
  } catch {
    return { automatedQaVerified: 0, needsReview: concreteListeningPreviewTotal, missingManifestEntries: concreteListeningPreviewTotal };
  }
}

export function getListeningAudioRuntimeDashboard() {
  if (typeof window !== "undefined") {
    return {
      audioFileCount: 0,
      manifestEntryCount: 0,
      latestRenderedAt: null as string | null,
      audioDirectory: "",
      recentAudio: [] as ListeningAudioManifestEntry[],
    };
  }

  try {
    const fs = require("fs") as typeof import("fs");
    const path = require("path") as typeof import("path");
    const root = process.cwd();
    const audioDirectory = path.join(root, "public", "generated", "listening", "audio");
    const manifestPath = path.join(root, "data", "question-bank", "listening-audio-manifest.json");
    const audioFileCount = fs.existsSync(audioDirectory)
      ? fs.readdirSync(audioDirectory).filter((name) => name.endsWith(".mp3")).length
      : 0;
    const manifest = fs.existsSync(manifestPath)
      ? (JSON.parse(fs.readFileSync(manifestPath, "utf8")) as Record<string, ListeningAudioManifestEntry>)
      : {};
    const entries = Object.values(manifest);
    const recentAudio = entries
      .sort((a, b) => String(b.renderedAt || "").localeCompare(String(a.renderedAt || "")))
      .slice(0, 8);

    return {
      audioFileCount,
      manifestEntryCount: entries.length,
      latestRenderedAt: recentAudio[0]?.renderedAt || null,
      audioDirectory,
      recentAudio,
    };
  } catch {
    return {
      audioFileCount: 0,
      manifestEntryCount: 0,
      latestRenderedAt: null,
      audioDirectory: "",
      recentAudio: [] as ListeningAudioManifestEntry[],
    };
  }
}


