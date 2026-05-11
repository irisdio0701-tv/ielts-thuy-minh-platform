import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

type Question = {
  id: string;
  skill?: string;
  answer?: string;
  alternatives?: string[];
  type?: string;
  question?: string;
};

type ManifestEntry = {
  questionId: string;
  audioPath: string;
  transcript?: string;
  provider?: string;
  transcriptModel?: string;
  ttsModel?: string;
  voice?: string;
  mimeType?: string;
  sizeBytes?: number;
  checksum?: string;
  durationSeconds?: number | null;
  bitrate?: number | null;
  renderedAt?: string;
};

type VerificationEntry = {
  questionId: string;
  status: "AUTOMATED_QA_VERIFIED" | "NEEDS_REVIEW";
  issues: string[];
  evidence: {
    audioPath: string;
    fileExists: boolean;
    sizeBytes: number;
    durationSeconds: number | null;
    bitrate: number | null;
    checksumMatches: boolean;
    transcriptWords: number;
    answerEvidenceFound: boolean;
    provider: string;
    ttsModel: string;
    voice: string;
    contentQuality: "pass" | "fail";
  };
};

const root = process.cwd();
const questionBankPath = path.join(root, "data", "question-bank", "ielts-question-bank.json");
const manifestPath = path.join(root, "data", "question-bank", "listening-audio-manifest.json");
const verificationPath = path.join(root, "data", "question-bank", "listening-audio-verification.json");
const reportPath = path.join(root, "reports", `listening-audio-qa-report-${Date.now()}.json`);

function normalise(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}

function readJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
}

function filePathFromAudioPath(audioPath: string) {
  const relative = audioPath.replace(/^\//, "").split("/").join(path.sep);
  return path.join(root, "public", relative);
}

function checksum(filePath: string) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function answerEvidenceFound(question: Question | undefined, transcript: string) {
  const values = [question?.answer, ...(question?.alternatives || [])]
    .filter((item): item is string => Boolean(item && item.trim()))
    .map(normalise)
    .filter(Boolean);
  const normalisedTranscript = normalise(transcript);
  if (!values.length) return false;
  return values.some((value) => normalisedTranscript.includes(value));
}

function looksTemplateGenerated(transcript: string) {
  const normalised = transcript.replace(/\s+/g, " ").trim();
  return (
    /^You will hear Section \d of an IELTS Listening practice recording\./i.test(normalised) ||
    normalised.includes("The speaker is discussing") ||
    normalised.includes("the speaker confirms that the correct answer is") ||
    normalised.includes("Listen carefully for the final confirmed detail")
  );
}

function hasRealListeningShape(transcript: string) {
  const normalised = transcript.replace(/\s+/g, " ").trim();
  const hasSpeakerTurns = /\b(Student|Tutor|Advisor|Lecturer|Professor|Interviewer|Speaker|Woman|Man|Host|Guide|Receptionist)\s*:/i.test(normalised);
  const hasContextualDetail = /\b(schedule|research|course|lecture|campus|library|museum|transport|survey|project|workshop|field trip|registration|assignment|experiment|environment|community)\b/i.test(normalised);
  const hasCompleteSentences = normalised.split(/[.!?]/).filter((sentence) => sentence.trim().split(/\s+/).length >= 6).length >= 8;
  return (hasSpeakerTurns || hasContextualDetail) && hasCompleteSentences;
}

function main() {
  const rawQuestionBank = readJson<{ questions?: Question[] }>(questionBankPath);
  const questions = new Map(
    (rawQuestionBank.questions || [])
      .filter((question) => question.skill === "listening")
      .map((question) => [question.id, question])
  );
  const manifest = readJson<Record<string, ManifestEntry>>(manifestPath);
  const entries = Object.values(manifest);
  const verification: Record<string, VerificationEntry> = {};

  for (const entry of entries) {
    const issues: string[] = [];
    const question = questions.get(entry.questionId);
    const diskPath = filePathFromAudioPath(entry.audioPath);
    const fileExists = fs.existsSync(diskPath);
    const actualSize = fileExists ? fs.statSync(diskPath).size : 0;
    const actualChecksum = fileExists ? checksum(diskPath) : "";
    const checksumMatches = Boolean(entry.checksum && actualChecksum === entry.checksum);
    const transcript = entry.transcript || "";
    const transcriptWords = transcript.trim() ? transcript.trim().split(/\s+/).length : 0;
    const hasAnswerEvidence = answerEvidenceFound(question, transcript);

    if (!question) issues.push("Question record is missing.");
    if (!fileExists) issues.push("Audio file is missing from disk.");
    if (actualSize <= 0) issues.push("Audio file is empty.");
    if (entry.sizeBytes && actualSize !== entry.sizeBytes) issues.push("Manifest size does not match file size.");
    if (!checksumMatches) issues.push("Manifest checksum does not match audio file checksum.");
    if (entry.mimeType !== "audio/mpeg") issues.push("Audio MIME type is not audio/mpeg.");
    if (!entry.durationSeconds || entry.durationSeconds < 15 || entry.durationSeconds > 900) issues.push("Audio duration is outside the accepted practice range.");
    if (!entry.bitrate || entry.bitrate < 64000) issues.push("Audio bitrate is missing or too low.");
    if (transcriptWords < 120) issues.push("Transcript is too short for a complete Listening item.");
    if (looksTemplateGenerated(transcript)) issues.push("Transcript is template-generated and not a complete original Listening script.");
    if (!hasRealListeningShape(transcript)) issues.push("Transcript does not yet have realistic IELTS Listening context or speaker structure.");
    if (!hasAnswerEvidence) issues.push("Transcript does not clearly contain the accepted answer evidence.");
    if (entry.provider !== "openai") issues.push("Audio provider is not OpenAI.");
    if (!entry.ttsModel) issues.push("TTS model is missing.");
    if (!entry.voice) issues.push("TTS voice is missing.");
    if (!entry.renderedAt) issues.push("Rendered timestamp is missing.");

    verification[entry.questionId] = {
      questionId: entry.questionId,
      status: issues.length === 0 ? "AUTOMATED_QA_VERIFIED" : "NEEDS_REVIEW",
      issues,
      evidence: {
        audioPath: entry.audioPath,
        fileExists,
        sizeBytes: actualSize,
        durationSeconds: entry.durationSeconds ?? null,
        bitrate: entry.bitrate ?? null,
        checksumMatches,
        transcriptWords,
        answerEvidenceFound: hasAnswerEvidence,
        provider: entry.provider || "unknown",
        ttsModel: entry.ttsModel || "unknown",
        voice: entry.voice || "unknown",
        contentQuality: looksTemplateGenerated(transcript) || !hasRealListeningShape(transcript) ? "fail" : "pass",
      },
    };
  }

  const verified = Object.values(verification).filter((entry) => entry.status === "AUTOMATED_QA_VERIFIED");
  const needsReview = Object.values(verification).filter((entry) => entry.status === "NEEDS_REVIEW");
  const summary = {
    generatedAt: new Date().toISOString(),
    totalListeningQuestions: questions.size,
    manifestEntries: entries.length,
    automatedQaVerified: verified.length,
    needsReview: needsReview.length,
    contentQualityNeedsReview: needsReview.filter((entry) =>
      entry.issues.some((issue) => issue.includes("template-generated") || issue.includes("realistic IELTS Listening context")),
    ).length,
    missingManifestEntries: Math.max(0, questions.size - entries.length),
    failedQuestionIds: needsReview.slice(0, 100).map((entry) => entry.questionId),
    publishPolicy:
      "Automated QA verification confirms technical/audio-answer integrity only. Teacher/admin approval is still required before final production publishing.",
  };

  fs.mkdirSync(path.dirname(verificationPath), { recursive: true });
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(verificationPath, JSON.stringify({ summary, items: verification }, null, 2));
  fs.writeFileSync(reportPath, JSON.stringify({ summary, failedItems: needsReview }, null, 2));
  console.log(JSON.stringify({ ok: needsReview.length === 0, reportPath, verificationPath, ...summary }, null, 2));
  if (needsReview.length > 0) process.exit(1);
}

main();
