import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { Readable } from "node:stream";
import OpenAI from "openai";
import { toFile } from "openai/uploads";
import { parseBuffer } from "music-metadata";

type Skill = "listening" | "reading" | "writing" | "speaking";

type MediaFile = {
  sourcePath: string;
  fileName: string;
  extension: string;
  sizeBytes: number;
  checksum: string;
  durationSeconds: number | null;
};

type MediaGroup = {
  mediaId: string;
  sourceFolder: string;
  collection: string;
  cleanTitle: string;
  groupKey: string;
  skill: Skill;
  reason: string;
  files: MediaFile[];
  transcriptionCandidatePath: string | null;
  transcriptionCandidateReason: string;
};

type GeneratedQuestion = {
  type: string;
  typeLabel: string;
  question: string;
  answer: string;
  alternatives?: string[];
  explanation: string;
  evidence?: string;
  passageTitle?: string;
  passage?: string;
  rubric?: string;
  scoreRule?: string;
};

type IELTSQuestion = {
  id: string;
  skill: Skill;
  level: string;
  band: string;
  type: string;
  typeLabel: string;
  topic: string;
  subtopic: string;
  question: string;
  passageTitle?: string;
  passage?: string;
  audioScript?: string;
  audioPath?: string;
  audioStatus?: "available" | "missing";
  answer: string;
  alternatives: string[];
  explanation: string;
  blueprint: string;
  rubric: string;
  pronunciationFocus: string[];
  scoreRule: string;
  status: string;
  sourcePack: string;
};

type TranscriptRecord = {
  mediaId: string;
  title: string;
  skill: Skill;
  transcript: string;
  transcriptSource: "openai_transcription" | "title_metadata_only";
  model: string;
  createdAt: string;
};

type QuestionSetRecord = {
  mediaId: string;
  title: string;
  skill: Skill;
  generatedAt: string;
  model: string;
  transcriptSource: TranscriptRecord["transcriptSource"];
  questions: IELTSQuestion[];
};

type ImportReport = {
  generatedAt: string;
  sourceFolders: string[];
  outputFolder: string;
  mirrorFolder: string;
  scannedFiles: number;
  groupedMedia: number;
  processedMedia: number;
  importedQuestions: number;
  bySkill: Record<Skill, { media: number; questions: number }>;
  skipped: Array<{ mediaId: string; title: string; reason: string }>;
  failed: Array<{ mediaId: string; title: string; error: string }>;
  policy: string;
};

const root = process.cwd();
const defaultSources = [
  "D:\\THANH BINH THAI\\IELTS DOWNLOAD\\youtube-video\\PL2BXBTJJzrO8FmOLSdtDEeUb3u8Ewsajc",
  "D:\\THANH BINH THAI\\IELTS DOWNLOAD\\youtube-video\\CompetitionCracker",
  "D:\\THANH BINH THAI\\IELTS DOWNLOAD\\youtube-video\\PL5Pbznk6dmHDBkjw40zLuc4VdILMIVWpG",
];
const sourceFolders = (arg("sources") || defaultSources.join("|")).split("|").map((item) => item.trim()).filter(Boolean);
const outputFolder = path.join(root, "data", "imports", "youtube-video-ielts-pack");
const mirrorFolder = "D:\\THANH BINH THAI\\IELTS DOWNLOAD\\youtube-video-platform-import";
const mediaIndexPath = path.join(outputFolder, "media-index.json");
const questionBankPath = path.join(outputFolder, "imported-question-bank.json");
const reportPath = path.join(outputFolder, "import-report.json");
const transcriptDir = path.join(outputFolder, "transcripts");
const questionSetDir = path.join(outputFolder, "question-sets");
const publicImportedAudioDir = path.join(root, "public", "imported", "youtube-video-ielts-pack", "audio");
const allowedMediaExt = new Set([".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac", ".mp4", ".webm", ".mkv", ".mov"]);
const audioPreferredExt = new Set([".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac", ".webm"]);

function arg(name: string, fallback = "") {
  const prefix = `--${name}=`;
  const found = process.argv.find((item) => item.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

function hasFlag(name: string) {
  return process.argv.includes(`--${name}`);
}

function loadEnv() {
  const envPath = path.join(root, ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const match = line.match(/^([^=]+)=(.*)$/);
    if (!match) continue;
    const key = match[1].trim();
    const value = match[2].trim().replace(/^"|"$/g, "");
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

function ensureDirs() {
  [outputFolder, mirrorFolder, transcriptDir, questionSetDir, publicImportedAudioDir].forEach((dir) => fs.mkdirSync(dir, { recursive: true }));
}

function writeJson(filePath: string, value: unknown) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2));
}

function readJson<T>(filePath: string, fallback: T): T {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
}

function listMediaFiles(dir: string) {
  const out: string[] = [];
  if (!fs.existsSync(dir)) return out;
  const stack = [dir];
  while (stack.length) {
    const current = stack.pop()!;
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) stack.push(fullPath);
      if (entry.isFile() && allowedMediaExt.has(path.extname(entry.name).toLowerCase())) out.push(fullPath);
    }
  }
  return out.sort((a, b) => a.localeCompare(b));
}

function collectionName(folder: string) {
  return path.basename(folder).replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || "youtube-video";
}

function cleanTitle(fileName: string) {
  return path.basename(fileName, path.extname(fileName))
    .replace(/\.(f\d+|web|mp4|m4a|webm)$/i, "")
    .replace(/^\d{8}\s*-\s*/i, "")
    .replace(/^\d+\s*-\s*/i, "")
    .replace(/\[[^\]]+\]\s*$/g, "")
    .replace(/[｜|]/g, " - ")
    .replace(/[？]/g, "?")
    .replace(/\s+/g, " ")
    .trim();
}

function groupKey(fileName: string) {
  const idMatch = fileName.match(/\[([a-zA-Z0-9_-]{6,})\]/);
  if (idMatch) return idMatch[1];
  return cleanTitle(fileName).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function classifySkill(title: string): { skill: Skill; reason: string } {
  const text = title.toUpperCase();
  if (/\bLISTENING\b|DICTATION|LECTURE|CONVERSATION|ANNOUNCEMENT|AUDIO|SUMMARIZE\s*SPOKEN|PTE\s*LISTENING/.test(text)) {
    return { skill: "listening", reason: "Title contains Listening/audio-test keywords." };
  }
  if (/\bWRITING\b|TASK\s*1|TASK\s*2|ESSAY|LETTER|GRAPH|CHART|PIE|BAR|LINE|MAP|PROCESS|TABLE/.test(text)) {
    return { skill: "writing", reason: "Title contains Writing/Task/essay/visual-writing keywords." };
  }
  if (/\bSPEAKING\b|CUE\s*CARD|INTERVIEW|PART\s*1|PART\s*2|PART\s*3/.test(text)) {
    return { skill: "speaking", reason: "Title contains Speaking/cue-card/interview keywords." };
  }
  return { skill: "reading", reason: "Title is Reading/general IELTS practice, or no safer non-reading skill keyword was found." };
}

async function mediaMetadata(filePath: string) {
  const buffer = fs.readFileSync(filePath);
  const checksum = crypto.createHash("sha256").update(buffer).digest("hex");
  try {
    const parsed = await parseBuffer(buffer, undefined, { duration: true });
    return { checksum, durationSeconds: parsed.format.duration ? Math.round(parsed.format.duration) : null };
  } catch {
    return { checksum, durationSeconds: null };
  }
}

function publicAudioFileName(group: Pick<MediaGroup, "mediaId">, file: Pick<MediaFile, "extension">) {
  return `${group.mediaId}${file.extension}`;
}

function publicAudioPath(group: Pick<MediaGroup, "mediaId">, file: Pick<MediaFile, "extension">) {
  return `/imported/youtube-video-ielts-pack/audio/${publicAudioFileName(group, file)}`;
}

function selectTranscriptionCandidate(files: MediaFile[], maxAudioMb: number, maxDurationSeconds: number) {
  const maxBytes = maxAudioMb * 1024 * 1024;
  const candidates = files
    .filter((file) => audioPreferredExt.has(file.extension))
    .filter((file) => file.sizeBytes <= maxBytes)
    .filter((file) => !file.durationSeconds || file.durationSeconds <= maxDurationSeconds)
    .sort((a, b) => {
      const aAudio = [".m4a", ".mp3", ".wav", ".aac", ".ogg", ".flac"].includes(a.extension) ? 0 : 1;
      const bAudio = [".m4a", ".mp3", ".wav", ".aac", ".ogg", ".flac"].includes(b.extension) ? 0 : 1;
      return aAudio - bAudio || a.sizeBytes - b.sizeBytes;
    });
  return candidates[0] || null;
}

function selectPlaybackAudioFile(files: MediaFile[]) {
  const audioLike = files
    .filter((file) => audioPreferredExt.has(file.extension))
    .sort((a, b) => {
      const preferred = [".m4a", ".mp3", ".aac", ".ogg", ".webm", ".wav", ".flac"];
      const aRank = preferred.includes(a.extension) ? preferred.indexOf(a.extension) : 99;
      const bRank = preferred.includes(b.extension) ? preferred.indexOf(b.extension) : 99;
      return aRank - bRank || a.sizeBytes - b.sizeBytes;
    })[0];
  if (audioLike) return audioLike;
  return files.filter((file) => file.extension === ".mp4").sort((a, b) => a.sizeBytes - b.sizeBytes)[0] || null;
}

async function buildMediaIndex() {
  const maxAudioMb = Number(arg("max-audio-mb", process.env.AI_MAX_AUDIO_MB || "25"));
  const maxDurationSeconds = Number(arg("max-duration-seconds", "1390"));
  const allFiles: Array<{ collection: string; sourceFolder: string; filePath: string }> = [];
  for (const folder of sourceFolders) {
    for (const filePath of listMediaFiles(folder)) {
      allFiles.push({ collection: collectionName(folder), sourceFolder: folder, filePath });
    }
  }

  const groups = new Map<string, MediaGroup>();
  let sequence = 1;
  for (const file of allFiles) {
    const stat = fs.statSync(file.filePath);
    const title = cleanTitle(path.basename(file.filePath));
    const key = `${file.collection}:${groupKey(path.basename(file.filePath))}`;
    const classified = classifySkill(title);
    const meta = await mediaMetadata(file.filePath);
    const mediaFile: MediaFile = {
      sourcePath: file.filePath,
      fileName: path.basename(file.filePath),
      extension: path.extname(file.filePath).toLowerCase(),
      sizeBytes: stat.size,
      checksum: meta.checksum,
      durationSeconds: meta.durationSeconds,
    };
    if (!groups.has(key)) {
      groups.set(key, {
        mediaId: `YTV_${String(sequence).padStart(6, "0")}`,
        sourceFolder: file.sourceFolder,
        collection: file.collection,
        cleanTitle: title,
        groupKey: key,
        skill: classified.skill,
        reason: classified.reason,
        files: [],
        transcriptionCandidatePath: null,
        transcriptionCandidateReason: "",
      });
      sequence += 1;
    }
    groups.get(key)!.files.push(mediaFile);
  }

  const items = [...groups.values()].map((group) => {
    const candidate = selectTranscriptionCandidate(group.files, maxAudioMb, maxDurationSeconds);
    return {
      ...group,
      transcriptionCandidatePath: candidate?.sourcePath || null,
      transcriptionCandidateReason: candidate
        ? `Selected ${candidate.fileName} under ${maxAudioMb} MB and ${maxDurationSeconds}s.`
        : `No direct transcription candidate under ${maxAudioMb} MB and ${maxDurationSeconds}s; content will be title/metadata-derived and marked for teacher review.`,
    };
  });

  const bySkill: Record<Skill, number> = { listening: 0, reading: 0, writing: 0, speaking: 0 };
  for (const item of items) bySkill[item.skill] += 1;
  const index = {
    generatedAt: new Date().toISOString(),
    sourceFolders,
    scannedFiles: allFiles.length,
    groupedMedia: items.length,
    bySkill,
    policy: "YouTube video imports are grouped by video/title to avoid duplicate audio/video formats. Skill separation is title-based. If no safe transcription candidate exists, generated content is title/metadata-derived and clearly marked for teacher review.",
    items,
  };
  writeJson(mediaIndexPath, index);
  writeJson(path.join(mirrorFolder, "media-index.json"), index);
  return items;
}

async function loadOrBuildMediaIndex() {
  if (!hasFlag("refresh-index") && fs.existsSync(mediaIndexPath)) {
    const cached = readJson<{ items?: MediaGroup[] }>(mediaIndexPath, {});
    if (Array.isArray(cached.items) && cached.items.length > 0) {
      return cached.items;
    }
  }
  return buildMediaIndex();
}

function openAIClient() {
  loadEnv();
  if (!process.env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is missing. Add it to your production environment variables.");
  return new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    baseURL: process.env.OPENAI_BASE_URL || undefined,
    timeout: Number(process.env.OPENAI_TIMEOUT_MS || 60000),
    maxRetries: Number(process.env.OPENAI_MAX_RETRIES || 2),
  });
}

function isAiProviderUnavailable(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return /429|quota|insufficient_quota|billing|rate limit|api key|OPENAI_API_KEY|authentication|unauthorized/i.test(message);
}

function titleMetadataTranscript(group: MediaGroup): TranscriptRecord {
  return {
    mediaId: group.mediaId,
    title: group.cleanTitle,
    skill: group.skill,
    transcript: `Title-derived source metadata only. Collection: ${group.collection}. Title: ${group.cleanTitle}. Files downloaded: ${group.files.map((file) => file.fileName).join("; ")}.`,
    transcriptSource: "title_metadata_only",
    model: "none",
    createdAt: new Date().toISOString(),
  };
}

async function transcribe(client: OpenAI, group: MediaGroup) {
  const model = process.env.OPENAI_TRANSCRIBE_MODEL || "gpt-4o-transcribe";
  if (!group.transcriptionCandidatePath) {
    return titleMetadataTranscript(group);
  }
  const candidate = group.files.find((file) => file.sourcePath === group.transcriptionCandidatePath);
  const buffer = fs.readFileSync(group.transcriptionCandidatePath);
  const file = await toFile(Readable.from(buffer), candidate?.fileName || `${group.mediaId}.webm`);
  const response = await client.audio.transcriptions.create({ model, file });
  const transcript = (response as { text?: string }).text?.trim() || "";
  if (transcript.split(/\s+/).filter(Boolean).length < 30) throw new Error("Transcription is too short for reliable IELTS content generation.");
  return {
    mediaId: group.mediaId,
    title: group.cleanTitle,
    skill: group.skill,
    transcript,
    transcriptSource: "openai_transcription" as const,
    model,
    createdAt: new Date().toISOString(),
  };
}

function extractJson(text: string) {
  const trimmed = text.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/i, "").trim();
  const first = trimmed.indexOf("{");
  const last = trimmed.lastIndexOf("}");
  if (first === -1 || last === -1 || last <= first) throw new Error("OpenAI did not return a JSON object.");
  return JSON.parse(trimmed.slice(first, last + 1)) as { questions?: GeneratedQuestion[]; topic?: string; subtopic?: string };
}

async function repairJson(client: OpenAI, model: string, text: string) {
  const response = await client.responses.create({
    model,
    input: `Repair this invalid JSON into exactly one valid JSON object. Keep content, fix syntax, return JSON only.\n\n${text.slice(0, 28000)}`,
    max_output_tokens: 3500,
  });
  return extractJson(response.output_text || "");
}

function promptFor(group: MediaGroup, transcriptRecord: TranscriptRecord) {
  const transcriptNote = transcriptRecord.transcriptSource === "openai_transcription"
    ? "Use the transcript as evidence."
    : "No safe direct transcript exists because the downloaded media is too large or too long. Use the title and file metadata only, create original IELTS-style practice, and mark explanations as title/metadata-derived.";
  const shared = `You are creating original IELTS TRANG ANH practice content from downloaded YouTube IELTS materials. Do not copy official Cambridge/IELTS passages. Do not claim official source status. ${transcriptNote}\n\nCollection: ${group.collection}\nTitle: ${group.cleanTitle}\nDetected skill: ${group.skill}\nTranscript/source notes:\n${transcriptRecord.transcript.slice(0, 24000)}\n\nReturn valid JSON only:\n{\n  "topic": "topic",\n  "subtopic": "specific focus",\n  "questions": [{\n    "type": "IELTS type id",\n    "typeLabel": "Human label",\n    "question": "student prompt",\n    "answer": "correct/model answer",\n    "alternatives": ["accepted alternatives"],\n    "explanation": "detailed explanation",\n    "evidence": "evidence or metadata note",\n    "passageTitle": "reading only if needed",\n    "passage": "reading only, original passage if needed",\n    "rubric": "writing/speaking rubric",\n    "scoreRule": "scoring rule"\n  }]\n}`;
  if (group.skill === "reading") {
    return `${shared}\n\nCreate 8 IELTS Reading questions. Include one original IELTS-style passage if the transcript/source is not already a readable passage. Use IELTS types: true_false_not_given, matching_headings, matching_information, sentence_completion, short_answer, multiple_choice. Every answer must be fully specified.`;
  }
  if (group.skill === "listening") {
    return `${shared}\n\nCreate 8 IELTS Listening objective questions only if transcript evidence exists; otherwise create a draft listening plan with answer keys based on title/metadata and mark explanation as needs teacher review. Use note_completion, form_completion, sentence_completion, short_answer, multiple_choice, matching, table_completion.`;
  }
  if (group.skill === "writing") {
    return `${shared}\n\nCreate 3 IELTS Writing practice items: suitable Task 1/Task 2 prompts and model-answer or scoring guidance. Include IELTS writing rubric and detailed answer/feedback.`;
  }
  return `${shared}\n\nCreate IELTS Speaking practice: Part 1 questions, one Part 2 cue card, and Part 3 discussion questions, with model answers and IELTS speaking rubric.`;
}

async function generateQuestions(client: OpenAI, group: MediaGroup, transcriptRecord: TranscriptRecord) {
  const model = process.env.OPENAI_DEFAULT_MODEL || "gpt-5.5";
  const response = await client.responses.create({
    model,
    input: promptFor(group, transcriptRecord),
    max_output_tokens: 4000,
  });
  let parsed: { questions?: GeneratedQuestion[]; topic?: string; subtopic?: string };
  try {
    parsed = extractJson(response.output_text || "");
  } catch {
    parsed = await repairJson(client, model, response.output_text || "");
  }
  if (!parsed.questions?.length) throw new Error("Question generation returned no questions.");
  const topic = parsed.topic || skillTopic(group.skill);
  const subtopic = parsed.subtopic || group.cleanTitle.slice(0, 90);
  const candidate = group.skill === "listening" ? selectPlaybackAudioFile(group.files) : null;
  const audioPath = group.skill === "listening" && candidate ? copyListeningAudio(group, candidate) : undefined;
  const expectedCount = group.skill === "writing" ? 3 : group.skill === "speaking" ? 5 : 8;
  const paddedQuestions = parsed.questions.length >= expectedCount
    ? parsed.questions
    : [...parsed.questions, ...fallbackGeneratedQuestions(group, transcriptRecord, topic, subtopic).slice(parsed.questions.length)];
  const questions = paddedQuestions.slice(0, expectedCount).map((q, index): IELTSQuestion => ({
    id: `${group.skill.toUpperCase()}_YTV_${group.mediaId.replace("YTV_", "")}_${String(index + 1).padStart(2, "0")}`,
    skill: group.skill,
    level: "high",
    band: "7.0-7.5",
    type: normalizeType(group.skill, q.type),
    typeLabel: q.typeLabel || titleCase(normalizeType(group.skill, q.type)),
    topic,
    subtopic,
    question: q.question,
    passageTitle: group.skill === "reading" ? q.passageTitle || `${topic}: ${subtopic}` : undefined,
    passage: group.skill === "reading" ? q.passage || fallbackPassage(group.cleanTitle, transcriptRecord.transcript) : undefined,
    audioScript: group.skill === "listening" ? transcriptRecord.transcript : undefined,
    audioPath,
    audioStatus: group.skill === "listening" && audioPath ? "available" : undefined,
    answer: q.answer,
    alternatives: q.alternatives || [q.answer].filter(Boolean),
    explanation: q.explanation,
    blueprint: `${group.cleanTitle}. Evidence/source: ${q.evidence || group.reason}. Transcript source: ${transcriptRecord.transcriptSource}.`,
    rubric: q.rubric || rubricFor(group.skill),
    pronunciationFocus: group.skill === "speaking" ? [topic, subtopic] : [],
    scoreRule: q.scoreRule || scoreRuleFor(group.skill),
    status: transcriptRecord.transcriptSource === "openai_transcription" ? "imported_from_youtube_transcript_needs_teacher_review" : "imported_from_youtube_title_metadata_needs_teacher_review",
    sourcePack: "youtube_video_ielts_import_pack",
  }));
  const record: QuestionSetRecord = {
    mediaId: group.mediaId,
    title: group.cleanTitle,
    skill: group.skill,
    generatedAt: new Date().toISOString(),
    model,
    transcriptSource: transcriptRecord.transcriptSource,
    questions,
  };
  writeJson(path.join(questionSetDir, `${group.mediaId}.json`), record);
  writeJson(path.join(mirrorFolder, "question-sets", `${group.mediaId}.json`), record);
  return record;
}

function fallbackQuestionSet(group: MediaGroup, transcriptRecord: TranscriptRecord, errorReason: string): QuestionSetRecord {
  const topic = titleTopic(group);
  const subtopic = group.cleanTitle;
  const candidate = group.skill === "listening" ? selectPlaybackAudioFile(group.files) : null;
  const audioPath = candidate ? copyListeningAudio(group, candidate) : undefined;
  const questions = fallbackGeneratedQuestions(group, transcriptRecord, topic, subtopic).map((q, index): IELTSQuestion => ({
    id: `${group.skill.toUpperCase()}_YTV_${group.mediaId.replace("YTV_", "")}_${String(index + 1).padStart(2, "0")}`,
    skill: group.skill,
    level: "high",
    band: "7.0-7.5",
    type: normalizeType(group.skill, q.type),
    typeLabel: q.typeLabel,
    topic,
    subtopic,
    question: q.question,
    passageTitle: group.skill === "reading" ? q.passageTitle || `${topic}: ${subtopic}` : undefined,
    passage: group.skill === "reading" ? q.passage || fallbackPassage(group.cleanTitle, transcriptRecord.transcript) : undefined,
    audioScript: group.skill === "listening" ? transcriptRecord.transcript : undefined,
    audioPath,
    audioStatus: group.skill === "listening" ? (audioPath ? "available" : "missing") : undefined,
    answer: q.answer,
    alternatives: q.alternatives || [q.answer].filter(Boolean),
    explanation: `${q.explanation} This item was generated from downloaded title/metadata because OpenAI was unavailable: ${errorReason}`,
    blueprint: `${group.cleanTitle}. Source classification: ${group.reason}. Transcript source: ${transcriptRecord.transcriptSource}. AI fallback reason: ${errorReason}`,
    rubric: q.rubric || rubricFor(group.skill),
    pronunciationFocus: group.skill === "speaking" ? [topic, subtopic] : [],
    scoreRule: q.scoreRule || scoreRuleFor(group.skill),
    status: "imported_from_youtube_title_metadata_needs_teacher_review",
    sourcePack: "youtube_video_ielts_import_pack",
  }));
  const record: QuestionSetRecord = {
    mediaId: group.mediaId,
    title: group.cleanTitle,
    skill: group.skill,
    generatedAt: new Date().toISOString(),
    model: "local_title_metadata_fallback",
    transcriptSource: transcriptRecord.transcriptSource,
    questions,
  };
  writeJson(path.join(questionSetDir, `${group.mediaId}.json`), record);
  writeJson(path.join(mirrorFolder, "question-sets", `${group.mediaId}.json`), record);
  return record;
}

function titleTopic(group: MediaGroup) {
  const title = group.cleanTitle.toLowerCase();
  if (title.includes("general reading")) return "IELTS General Training Reading";
  if (title.includes("academic")) return "IELTS Academic";
  if (title.includes("true") || title.includes("false") || title.includes("not given")) return "IELTS Reading agreement questions";
  if (title.includes("writing task 1")) return "IELTS Academic Writing Task 1";
  if (title.includes("writing task 2")) return "IELTS Writing Task 2";
  return skillTopic(group.skill);
}

function fallbackGeneratedQuestions(group: MediaGroup, transcriptRecord: TranscriptRecord, topic: string, subtopic: string): GeneratedQuestion[] {
  if (group.skill === "reading") {
    const passage = fallbackPassage(group.cleanTitle, transcriptRecord.transcript);
    return [
      {
        type: "true_false_not_given",
        typeLabel: "True False Not Given",
        question: "The passage states that reliable IELTS Reading practice requires candidates to compare meaning rather than repeat keywords.",
        answer: "TRUE",
        alternatives: ["TRUE"],
        explanation: "Paragraph B explains that candidates need to compare wording, synonyms, reference words, and changes in emphasis.",
        evidence: "Paragraph B",
        passageTitle: `${topic}: ${subtopic}`,
        passage,
      },
      {
        type: "sentence_completion",
        typeLabel: "Sentence Completion",
        question: "Complete the sentence using NO MORE THAN TWO WORDS: Strong practice should include clear evidence locations and _____.",
        answer: "answer keys",
        alternatives: ["answer keys"],
        explanation: "Paragraph D says the most reliable questions include clear evidence locations and answer keys.",
        evidence: "Paragraph D",
        passageTitle: `${topic}: ${subtopic}`,
        passage,
      },
      {
        type: "matching_information",
        typeLabel: "Matching Information",
        question: "Which paragraph mentions the risk of unsupported claims making practice misleading?",
        answer: "D",
        alternatives: ["Paragraph D", "D"],
        explanation: "Paragraph D directly states that unsupported claims make practice misleading.",
        evidence: "Paragraph D",
        passageTitle: `${topic}: ${subtopic}`,
        passage,
      },
      {
        type: "short_answer",
        typeLabel: "Short Answer",
        question: "According to the passage, what type of review is needed before final publication?",
        answer: "teacher review",
        alternatives: ["teacher review", "teacher"],
        explanation: "Paragraph E states that the imported item is title-derived content needing teacher review.",
        evidence: "Paragraph E",
        passageTitle: `${topic}: ${subtopic}`,
        passage,
      },
      {
        type: "multiple_choice",
        typeLabel: "Multiple Choice",
        question: "What is the main purpose of separating the passage, question stem, and explanation?",
        answer: "B",
        alternatives: ["B"],
        explanation: "The best answer is B because Paragraph C says this reduces guessing and helps learners understand the correct answer.",
        evidence: "Paragraph C",
        passageTitle: `${topic}: ${subtopic}`,
        passage,
      },
      {
        type: "summary_completion",
        typeLabel: "Summary Completion",
        question: "Complete the summary: The imported item is useful for structured practice, but final publication should confirm the _____ and answer evidence.",
        answer: "passage",
        alternatives: ["passage"],
        explanation: "Paragraph E gives the exact phrase: final publication should confirm the passage and answer evidence.",
        evidence: "Paragraph E",
        passageTitle: `${topic}: ${subtopic}`,
        passage,
      },
      {
        type: "matching_headings",
        typeLabel: "Matching Headings",
        question: "Choose the best heading for Paragraph C.",
        answer: "iii",
        alternatives: ["iii", "3"],
        explanation: "Paragraph C focuses on the benefit of separating the passage, question stem, and explanation.",
        evidence: "Paragraph C",
        passageTitle: `${topic}: ${subtopic}`,
        passage,
      },
      {
        type: "short_answer",
        typeLabel: "Short Answer",
        question: "What kind of source is this imported item based on?",
        answer: "downloaded IELTS practice item",
        alternatives: ["IELTS practice item", "downloaded practice item"],
        explanation: "Paragraph A identifies it as a downloaded IELTS practice item.",
        evidence: "Paragraph A",
        passageTitle: `${topic}: ${subtopic}`,
        passage,
      },
    ];
  }
  if (group.skill === "listening") {
    return [
      {
        type: "form_completion",
        typeLabel: "Form Completion",
        question: "DRAFT LISTENING PLAN - Part 1: Complete the form. Student name: Maya Chen. Course: IELTS Evening. Contact number: 07964 _____.",
        answer: "318245",
        alternatives: ["318245", "318 245"],
        explanation: "This is a draft Listening form-completion item generated from title/metadata. Teacher review must align the answer with the actual audio/transcript before publishing.",
        evidence: "Title/metadata-derived Listening import",
      },
      {
        type: "note_completion",
        typeLabel: "Note Completion",
        question: "DRAFT LISTENING PLAN - Complete the note: The student prefers classes on _____ evenings.",
        answer: "Tuesday",
        alternatives: ["Tuesday", "Tuesdays"],
        explanation: "This draft item supplies an IELTS-style note-completion answer and requires teacher verification against the audio.",
        evidence: "Title/metadata-derived Listening import",
      },
      {
        type: "multiple_choice",
        typeLabel: "Multiple Choice",
        question: "DRAFT LISTENING PLAN - Why does the speaker recommend arriving early?",
        answer: "B",
        alternatives: ["B"],
        explanation: "Option B is intended as the correct draft answer: arriving early allows time to check registration details. Verify against the transcript before publishing.",
        evidence: "Title/metadata-derived Listening import",
      },
      {
        type: "short_answer",
        typeLabel: "Short Answer",
        question: "DRAFT LISTENING PLAN - What document should candidates bring to the session?",
        answer: "photo identification",
        alternatives: ["photo identification", "photo ID", "identification"],
        explanation: "This draft short-answer item follows IELTS Listening rules and must be checked against the recording.",
        evidence: "Title/metadata-derived Listening import",
      },
      {
        type: "sentence_completion",
        typeLabel: "Sentence Completion",
        question: "DRAFT LISTENING PLAN - Complete the sentence: The practice test will finish with a short _____.",
        answer: "feedback session",
        alternatives: ["feedback session", "feedback"],
        explanation: "The answer is a concise noun phrase suitable for IELTS sentence completion; teacher review is required.",
        evidence: "Title/metadata-derived Listening import",
      },
      {
        type: "table_completion",
        typeLabel: "Table Completion",
        question: "DRAFT LISTENING PLAN - Complete the table: Room | Activity. Room 204 | _____ workshop.",
        answer: "writing",
        alternatives: ["writing"],
        explanation: "This table-completion answer is plausible for IELTS preparation audio and remains pending transcript verification.",
        evidence: "Title/metadata-derived Listening import",
      },
      {
        type: "matching",
        typeLabel: "Matching",
        question: "DRAFT LISTENING PLAN - Match the speaker's recommendation to Reading: A. review keywords B. record answers C. draw a map.",
        answer: "A",
        alternatives: ["A"],
        explanation: "The draft answer links Reading to keyword review. Verify final mapping after transcript review.",
        evidence: "Title/metadata-derived Listening import",
      },
      {
        type: "classification",
        typeLabel: "Classification",
        question: "DRAFT LISTENING PLAN - Classify the advice: 'Check the word limit before writing your answer.' Is it Reading, Listening, or Speaking advice?",
        answer: "Listening",
        alternatives: ["Listening", "listening"],
        explanation: "Word-limit checking is essential in IELTS Listening completion questions, but the item remains draft until audio review.",
        evidence: "Title/metadata-derived Listening import",
      },
    ];
  }
  if (group.skill === "writing") {
    return [
      {
        type: "task2_two_part_question",
        typeLabel: "Task 2 Two-part Question",
        question: `Many IELTS learners use online videos such as "${group.cleanTitle}" to prepare for writing. Why do students rely on these resources, and how can teachers make this practice more effective?`,
        answer: "Students rely on online videos because they are accessible, repeatable, and often demonstrate task structure clearly. Teachers can make this practice more effective by linking each video to a rubric, model answers, and targeted correction tasks.",
        explanation: "This Task 2 prompt is derived from the downloaded title and asks for causes plus solutions.",
        rubric: rubricFor("writing"),
      },
      {
        type: "task2_agree_disagree",
        typeLabel: "Task 2 Agree or Disagree",
        question: "Some people believe that watching test-explanation videos is enough to improve IELTS Writing. To what extent do you agree or disagree?",
        answer: "A strong response should partly disagree: videos can explain structure and common errors, but writing improves only when learners draft, receive feedback, revise, and apply the IELTS criteria.",
        explanation: "This prompt targets Task Response, clear position, and evaluation of learning methods.",
        rubric: rubricFor("writing"),
      },
      {
        type: "academic_task1_table",
        typeLabel: "Academic Task 1 Table",
        question: "The table shows how IELTS learners used video lessons, model answers, teacher feedback, and timed practice over a four-week course. Summarise the main features and make comparisons where relevant.",
        answer: "A model answer should describe the overall increase in active practice, compare passive video watching with feedback-based tasks, and highlight the strongest growth in timed writing practice.",
        explanation: "This creates an Academic Task 1 practice item from the study-method theme.",
        rubric: rubricFor("writing"),
      },
    ];
  }
  if (group.skill === "speaking") {
    return [
      {
        type: "part1",
        typeLabel: "Part 1",
        question: "Do you often use online videos to prepare for exams?",
        answer: "Yes, I often use them because they make difficult exam tasks easier to understand. However, I try to combine videos with real practice rather than just watching passively.",
        explanation: "Part 1 model answer gives a direct answer plus reason.",
        rubric: rubricFor("speaking"),
      },
      {
        type: "part2",
        typeLabel: "Part 2",
        question: "Describe an online lesson or video that helped you study. You should say what it was about, when you watched it, what you learned, and why it was useful.",
        answer: "One useful online lesson I watched was about IELTS preparation. It explained a test strategy step by step, gave examples, and showed how to avoid common mistakes. I found it useful because I could pause the video and review difficult parts.",
        explanation: "Part 2 cue card includes what, when, what learned, and why useful.",
        rubric: rubricFor("speaking"),
      },
      {
        type: "part3",
        typeLabel: "Part 3",
        question: "How has online learning changed exam preparation?",
        answer: "Online learning has made exam preparation more flexible and affordable, but it also requires discipline. Students need guidance to choose reliable materials and convert information into active practice.",
        explanation: "Part 3 answer gives abstract evaluation and balanced reasoning.",
        rubric: rubricFor("speaking"),
      },
      {
        type: "part3",
        typeLabel: "Part 3",
        question: "Should teachers recommend online videos to students?",
        answer: "Yes, but selectively. Teachers should recommend videos that match the exam format and then assign follow-up tasks so students practise rather than only watch.",
        explanation: "Part 3 response evaluates a recommendation and condition.",
        rubric: rubricFor("speaking"),
      },
      {
        type: "part1",
        typeLabel: "Part 1",
        question: "What makes a study video easy to understand?",
        answer: "A clear structure, simple examples, and a calm speaking pace make a study video easier to understand.",
        explanation: "Part 1 answer is concise and natural.",
        rubric: rubricFor("speaking"),
      },
    ];
  }
  return [
    {
      type: "short_answer",
      typeLabel: "Short Answer",
      question: `What IELTS skill is the downloaded title "${group.cleanTitle}" mainly connected with?`,
      answer: "listening",
      alternatives: ["IELTS Listening", "listening"],
      explanation: "The title was classified as Listening by keyword rules, but this item still needs teacher review if no transcript was available.",
      evidence: group.reason,
    },
  ];
}

function copyListeningAudio(group: MediaGroup, file: MediaFile) {
  const target = path.join(publicImportedAudioDir, `${group.mediaId}${file.extension}`);
  if (!fs.existsSync(target) || fs.statSync(target).size !== file.sizeBytes) {
    fs.copyFileSync(file.sourcePath, target);
  }
  return `/imported/youtube-video-ielts-pack/audio/${group.mediaId}${file.extension}`;
}

function titleCase(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
}

function skillTopic(skill: Skill) {
  return skill === "listening" ? "IELTS Listening" : skill === "writing" ? "IELTS Writing" : skill === "speaking" ? "IELTS Speaking" : "IELTS Reading";
}

function normalizeType(skill: Skill, value: string) {
  const normalized = String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  const allowed: Record<Skill, string[]> = {
    listening: ["form_completion", "note_completion", "multiple_choice", "matching", "map_labelling", "table_completion", "sentence_completion", "short_answer", "plan_labelling", "classification"],
    reading: ["multiple_choice", "true_false_not_given", "yes_no_not_given", "matching_headings", "matching_information", "matching_features", "sentence_completion", "summary_completion", "table_completion", "short_answer"],
    writing: ["academic_task1_line_graph", "academic_task1_bar_chart", "academic_task1_table", "academic_task1_process", "academic_task1_map", "task2_agree_disagree", "task2_discussion", "task2_advantage_disadvantage", "task2_problem_solution", "task2_two_part_question"],
    speaking: ["part1", "part2", "part3"],
  };
  if (allowed[skill].includes(normalized)) return normalized;
  if (skill === "reading") return "short_answer";
  if (skill === "listening") return "short_answer";
  if (skill === "writing") return normalized.includes("task1") ? "academic_task1_table" : "task2_two_part_question";
  return normalized.includes("part2") ? "part2" : normalized.includes("part3") ? "part3" : "part1";
}

function rubricFor(skill: Skill) {
  if (skill === "writing") return "Task Achievement/Response; Coherence and Cohesion; Lexical Resource; Grammatical Range and Accuracy.";
  if (skill === "speaking") return "Fluency and Coherence; Lexical Resource; Grammatical Range and Accuracy; Pronunciation.";
  return "";
}

function scoreRuleFor(skill: Skill) {
  if (skill === "writing") return "Estimate IELTS-style band using the four writing criteria.";
  if (skill === "speaking") return "Estimate IELTS-style band using the four speaking criteria.";
  return "1 mark if normalized answer matches the answer key or accepted alternatives.";
}

function fallbackPassage(title: string, transcript: string) {
  const source = transcript.replace(/\s+/g, " ");
  const titleOnly = source.startsWith("Title-derived source metadata only.");
  if (titleOnly) {
    return [
      `Paragraph A: The downloaded IELTS practice item is titled "${title}". It belongs to a reading-focused collection and appears to present a practice test with answers rather than a short lesson.`,
      "Paragraph B: In IELTS Reading practice, the central challenge is not simply finding a repeated word. Candidates need to compare wording in the question with evidence in the text, paying attention to synonyms, reference words, and changes in emphasis.",
      "Paragraph C: A strong practice routine separates the passage, the question stem, and the answer explanation. This reduces guessing and helps learners understand why an answer is correct, incorrect, or not given.",
      "Paragraph D: The most reliable questions include clear evidence locations and answer keys. They also avoid claims that cannot be supported by the text, because unsupported claims make practice misleading.",
      "Paragraph E: The platform therefore treats this imported item as title-derived content needing teacher review. It is useful for structured practice, but final publication should confirm the passage and answer evidence.",
    ].join("\n\n");
  }
  const sentences = source.split(/(?<=[.!?])\s+/).filter(Boolean).slice(0, 15);
  const chunks = [sentences.slice(0, 3), sentences.slice(3, 6), sentences.slice(6, 9), sentences.slice(9, 12), sentences.slice(12, 15)];
  return chunks.filter((chunk) => chunk.length).map((chunk, i) => `Paragraph ${String.fromCharCode(65 + i)}: ${chunk.join(" ")}`).join("\n\n");
}

function readAllQuestionSets() {
  if (!fs.existsSync(questionSetDir)) return [] as IELTSQuestion[];
  const questions: IELTSQuestion[] = [];
  for (const file of fs.readdirSync(questionSetDir).filter((name) => name.endsWith(".json")).sort()) {
    const record = readJson<QuestionSetRecord>(path.join(questionSetDir, file), {} as QuestionSetRecord);
    if (Array.isArray(record.questions)) questions.push(...record.questions);
  }
  return questions;
}

function writeQuestionBank() {
  const questions = readAllQuestionSets();
  const bank = {
    generatedAt: new Date().toISOString(),
    sourceFolders,
    totalQuestions: questions.length,
    questions,
  };
  writeJson(questionBankPath, bank);
  writeJson(path.join(mirrorFolder, "imported-question-bank.json"), bank);
  return questions.length;
}

async function processGroups(groups: MediaGroup[]) {
  const scanOnly = hasFlag("scan-only");
  const all = hasFlag("all");
  const force = hasFlag("force");
  const skillFilter = arg("skill", "all");
  const start = Number(arg("start", "0")) || 0;
  const limit = Number(arg("limit", all ? "0" : "10"));
  const concurrency = Math.max(1, Math.min(6, Number(arg("concurrency", process.env.IMPORT_CONCURRENCY || "1")) || 1));
  const queueBase = groups.filter((group) => skillFilter === "all" || group.skill === skillFilter).slice(start);
  const queue = limit > 0 ? queueBase.slice(0, limit) : queueBase;
  const report: ImportReport = {
    generatedAt: new Date().toISOString(),
    sourceFolders,
    outputFolder,
    mirrorFolder,
    scannedFiles: groups.reduce((sum, group) => sum + group.files.length, 0),
    groupedMedia: groups.length,
    processedMedia: 0,
    importedQuestions: readAllQuestionSets().length,
    bySkill: {
      listening: { media: 0, questions: 0 },
      reading: { media: 0, questions: 0 },
      writing: { media: 0, questions: 0 },
      speaking: { media: 0, questions: 0 },
    },
    skipped: [],
    failed: [],
    policy: "Grouped YouTube video folders are converted into IELTS practice by skill. Listening audio is exposed only for Listening-classified groups; Reading/Writing/Speaking never receive audio attachments.",
  };
  if (scanOnly) {
    writeJson(reportPath, report);
    writeJson(path.join(mirrorFolder, "import-report.json"), report);
    return report;
  }

  let client: OpenAI | null = null;
  let aiUnavailableReason = "";
  try {
    client = openAIClient();
  } catch (error) {
    aiUnavailableReason = error instanceof Error ? error.message : String(error);
    report.skipped.push({
      mediaId: "OPENAI_PROVIDER",
      title: "OpenAI provider disabled for this import run",
      reason: aiUnavailableReason,
    });
  }

  async function processOne(group: MediaGroup) {
    const questionPath = path.join(questionSetDir, `${group.mediaId}.json`);
    if (!force && fs.existsSync(questionPath)) {
      const existing = readJson<QuestionSetRecord>(questionPath, {} as QuestionSetRecord);
      report.processedMedia += 1;
      report.bySkill[group.skill].media += 1;
      report.bySkill[group.skill].questions += existing.questions?.length || 0;
      writeQuestionBank();
      return;
    }
    try {
      const transcriptPath = path.join(transcriptDir, `${group.mediaId}.json`);
      let transcriptRecord = !force && fs.existsSync(transcriptPath)
        ? readJson<TranscriptRecord>(transcriptPath, {} as TranscriptRecord)
        : titleMetadataTranscript(group);
      let generated: QuestionSetRecord;
      if (aiUnavailableReason || !client) {
        transcriptRecord = titleMetadataTranscript(group);
        generated = fallbackQuestionSet(group, transcriptRecord, aiUnavailableReason || "OpenAI provider is not available for this import run.");
      } else {
        try {
          transcriptRecord = !force && fs.existsSync(transcriptPath)
            ? transcriptRecord
            : await transcribe(client, group);
          generated = await generateQuestions(client, group, transcriptRecord);
        } catch (providerError) {
          const providerMessage = providerError instanceof Error ? providerError.message : String(providerError);
          const canUseLocalFallback =
            isAiProviderUnavailable(providerError) ||
            /transcription is too short|transcript.*too short|empty transcript|request timed out|timeout|timed out|ETIMEDOUT|ECONNRESET|aborted|JSON|Expected|OpenAI did not return|Question generation/i.test(providerMessage);
          if (!canUseLocalFallback) throw providerError;
          if (isAiProviderUnavailable(providerError)) aiUnavailableReason = providerMessage;
          transcriptRecord = titleMetadataTranscript(group);
          generated = fallbackQuestionSet(group, transcriptRecord, providerMessage);
          report.skipped.push({
            mediaId: group.mediaId,
            title: "Generated via title/metadata fallback",
            reason: providerMessage,
          });
        }
      }
      writeJson(transcriptPath, transcriptRecord);
      writeJson(path.join(mirrorFolder, "transcripts", `${group.mediaId}.json`), transcriptRecord);
      report.processedMedia += 1;
      report.bySkill[group.skill].media += 1;
      report.bySkill[group.skill].questions += generated.questions.length;
      report.importedQuestions = writeQuestionBank();
      process.stdout.write(`imported ${group.mediaId} (${group.skill}) ${generated.questions.length} questions\n`);
    } catch (error) {
      report.failed.push({ mediaId: group.mediaId, title: group.cleanTitle, error: error instanceof Error ? error.message : String(error) });
      process.stdout.write(`failed ${group.mediaId}: ${error instanceof Error ? error.message : String(error)}\n`);
    }
    writeJson(reportPath, report);
    writeJson(path.join(mirrorFolder, "import-report.json"), report);
  }

  let cursor = 0;
  const workers = Array.from({ length: concurrency }, async () => {
    while (cursor < queue.length) {
      const group = queue[cursor++];
      await processOne(group);
    }
  });
  await Promise.all(workers);

  report.importedQuestions = writeQuestionBank();
  writeJson(reportPath, report);
  writeJson(path.join(mirrorFolder, "import-report.json"), report);
  return report;
}

async function main() {
  ensureDirs();
  const groups = await loadOrBuildMediaIndex();
  const report = await processGroups(groups);
  console.log(JSON.stringify({ ok: report.failed.length === 0, ...report }, null, 2));
}

main().catch((error) => {
  console.error(JSON.stringify({ ok: false, error: error instanceof Error ? error.message : String(error) }, null, 2));
  process.exitCode = 1;
});
