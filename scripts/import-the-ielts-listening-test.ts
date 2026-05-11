import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { Readable } from "node:stream";
import OpenAI from "openai";
import { toFile } from "openai/uploads";
import { parseBuffer } from "music-metadata";

type Skill = "listening" | "reading" | "writing" | "speaking";

type MediaItem = {
  mediaId: string;
  sourcePath: string;
  fileName: string;
  cleanTitle: string;
  skill: Skill;
  reason: string;
  extension: string;
  sizeBytes: number;
  durationSeconds: number | null;
  checksum: string;
  studentAudioPath: string | null;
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
  model: string;
  createdAt: string;
};

type QuestionSetRecord = {
  mediaId: string;
  title: string;
  skill: Skill;
  generatedAt: string;
  model: string;
  questions: IELTSQuestion[];
};

type ImportReport = {
  generatedAt: string;
  sourceFolder: string;
  outputFolder: string;
  mirrorFolder: string;
  scannedAudio: number;
  processedAudio: number;
  importedQuestions: number;
  bySkill: Record<Skill, { media: number; questions: number }>;
  skipped: Array<{ mediaId: string; fileName: string; reason: string }>;
  failed: Array<{ mediaId: string; fileName: string; error: string }>;
  policy: string;
};

const root = process.cwd();
const defaultSourceFolder = "D:\\THANH BINH THAI\\IELTS DOWNLOAD\\youtube-audio\\TheIELTSListeningTest";
const sourceFolder = arg("source", defaultSourceFolder);
const outputFolder = path.join(root, "data", "imports", "the-ielts-listening-test");
const mirrorFolder = "D:\\THANH BINH THAI\\IELTS DOWNLOAD\\TheIELTSListeningTest-platform-import";
const mediaIndexPath = path.join(outputFolder, "media-index.json");
const questionBankPath = path.join(outputFolder, "imported-question-bank.json");
const reportPath = path.join(outputFolder, "import-report.json");
const transcriptDir = path.join(outputFolder, "transcripts");
const questionSetDir = path.join(outputFolder, "question-sets");
const publicImportedAudioDir = path.join(root, "public", "imported", "the-ielts-listening-test", "audio");
const mirrorReportPath = path.join(mirrorFolder, "import-report.json");
const mirrorQuestionBankPath = path.join(mirrorFolder, "imported-question-bank.json");
const allowedAudioExt = new Set([".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac", ".mp4", ".webm"]);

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

function arg(name: string, fallback = "") {
  const prefix = `--${name}=`;
  const found = process.argv.find((item) => item.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

function hasFlag(name: string) {
  return process.argv.includes(`--${name}`);
}

function ensureDirs() {
  [outputFolder, transcriptDir, questionSetDir, publicImportedAudioDir, mirrorFolder].forEach((dir) => fs.mkdirSync(dir, { recursive: true }));
}

function writeJson(filePath: string, value: unknown) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2));
}

function readJson<T>(filePath: string, fallback: T): T {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
}

function listAudioFiles(dir: string) {
  const out: string[] = [];
  const stack = [dir];
  while (stack.length) {
    const current = stack.pop()!;
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) stack.push(fullPath);
      if (entry.isFile() && allowedAudioExt.has(path.extname(entry.name).toLowerCase())) out.push(fullPath);
    }
  }
  return out.sort((a, b) => a.localeCompare(b));
}

function cleanTitle(fileName: string) {
  return path.basename(fileName, path.extname(fileName))
    .replace(/^\d{8}\s*-\s*/i, "")
    .replace(/\[[^\]]+\]\s*$/g, "")
    .replace(/[｜|]/g, " - ")
    .replace(/[？]/g, "?")
    .replace(/\s+/g, " ")
    .trim();
}

function classifySkill(title: string): { skill: Skill; reason: string } {
  const text = title.toUpperCase();
  if (/\bWRITING\b|TASK\s*1|TASK\s*2|ESSAY|LETTER|GRAPH|CHART|PIE|BAR|LINE|MAP|PROCESS|TABLE/.test(text)) {
    return { skill: "writing", reason: "Title contains IELTS Writing/Task/essay/visual-writing keywords." };
  }
  if (/\bSPEAKING\b|CUE\s*CARD|INTERVIEW|PART\s*1|PART\s*2|PART\s*3/.test(text)) {
    return { skill: "speaking", reason: "Title contains IELTS Speaking/cue-card/interview keywords." };
  }
  if (/\bREADING\b|SKIMMING|SCANNING|HEADINGS?|TRUE\s*FALSE|YES\s*NO|MATCHING|MCQ|SYNONYM/.test(text)) {
    return { skill: "reading", reason: "Title contains IELTS Reading/question-strategy keywords." };
  }
  if (/\bLISTENING\b|DICTATION|LECTURE|CONVERSATION|ANNOUNCEMENT|AUDIO|PTE\s*LISTENING|SUMMARIZE\s*SPOKEN/.test(text)) {
    return { skill: "listening", reason: "Title contains IELTS/PTE Listening/audio-test keywords." };
  }
  return { skill: "reading", reason: "No single skill keyword found; classified as Reading/Vocabulary strategy instead of attaching audio to another skill." };
}

function publicAudioFileName(item: Pick<MediaItem, "mediaId" | "extension">) {
  return `${item.mediaId}${item.extension}`;
}

function publicAudioPath(item: Pick<MediaItem, "mediaId" | "extension">) {
  return `/imported/the-ielts-listening-test/audio/${publicAudioFileName(item)}`;
}

function publicAudioDiskPath(item: Pick<MediaItem, "mediaId" | "extension">) {
  return path.join(publicImportedAudioDir, publicAudioFileName(item));
}

function ensureListeningPublicAudioCopy(item: MediaItem) {
  if (item.skill !== "listening") return;
  const target = publicAudioDiskPath(item);
  if (fs.existsSync(target) && fs.statSync(target).size === item.sizeBytes) return;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(item.sourcePath, target);
}

function normalizeQuestionSetAudio(record: QuestionSetRecord, item: MediaItem) {
  if (item.skill !== "listening") return record;
  const nextPath = publicAudioPath(item);
  const questions = record.questions.map((question) => ({
    ...question,
    audioPath: nextPath,
    audioStatus: "available" as const,
  }));
  return { ...record, questions };
}

async function audioMetadata(filePath: string) {
  const buffer = fs.readFileSync(filePath);
  const checksum = crypto.createHash("sha256").update(buffer).digest("hex");
  try {
    const parsed = await parseBuffer(buffer, undefined, { duration: true });
    return {
      checksum,
      durationSeconds: parsed.format.duration ? Math.round(parsed.format.duration) : null,
    };
  } catch {
    return { checksum, durationSeconds: null };
  }
}

async function buildMediaIndex() {
  if (!fs.existsSync(sourceFolder)) {
    throw new Error(`Source folder not found: ${sourceFolder}`);
  }
  const files = listAudioFiles(sourceFolder);
  const existing = readJson<{ items?: MediaItem[] }>(mediaIndexPath, { items: [] });
  const existingByPath = new Map((existing.items || []).map((item) => [item.sourcePath, item]));
  const items: MediaItem[] = [];
  for (let index = 0; index < files.length; index += 1) {
    const sourcePath = files[index];
    const stat = fs.statSync(sourcePath);
    const previous = existingByPath.get(sourcePath);
    const title = cleanTitle(path.basename(sourcePath));
    const classified = classifySkill(title);
    const mediaId = previous?.mediaId || `TILT_${String(index + 1).padStart(6, "0")}`;
    const meta = previous?.checksum && previous.sizeBytes === stat.size
      ? { checksum: previous.checksum, durationSeconds: previous.durationSeconds }
      : await audioMetadata(sourcePath);
    const studentAudioPath = classified.skill === "listening" ? publicAudioPath({ mediaId, extension: path.extname(sourcePath).toLowerCase() }) : null;
    items.push({
      mediaId,
      sourcePath,
      fileName: path.basename(sourcePath),
      cleanTitle: title,
      skill: classified.skill,
      reason: classified.reason,
      extension: path.extname(sourcePath).toLowerCase(),
      sizeBytes: stat.size,
      durationSeconds: meta.durationSeconds,
      checksum: meta.checksum,
      studentAudioPath,
    });
  }
  const bySkill = countMediaBySkill(items);
  const index = {
    generatedAt: new Date().toISOString(),
    sourceFolder,
    totalAudio: items.length,
    bySkill,
    policy: "Title-based skill separation is strict. Only items classified as Listening expose audio in practice. Reading/Writing/Speaking items use title/transcript-derived practice without attaching listening audio.",
    items,
  };
  writeJson(mediaIndexPath, index);
  writeJson(path.join(mirrorFolder, "media-index.json"), index);
  return items;
}

function countMediaBySkill(items: MediaItem[]) {
  const bySkill: Record<Skill, number> = { listening: 0, reading: 0, writing: 0, speaking: 0 };
  for (const item of items) bySkill[item.skill] += 1;
  return bySkill;
}

function openAIClient() {
  loadEnv();
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is missing. Add it to your production environment variables.");
  }
  return new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    baseURL: process.env.OPENAI_BASE_URL || undefined,
    timeout: Number(process.env.OPENAI_TIMEOUT_MS || 60000),
    maxRetries: Number(process.env.OPENAI_MAX_RETRIES || 2),
  });
}

async function transcribe(client: OpenAI, item: MediaItem) {
  const model = process.env.OPENAI_TRANSCRIBE_MODEL || "gpt-4o-transcribe";
  const buffer = fs.readFileSync(item.sourcePath);
  const file = await toFile(Readable.from(buffer), item.fileName);
  const response = await client.audio.transcriptions.create({ model, file });
  const transcript = (response as { text?: string }).text?.trim() || "";
  if (transcript.split(/\s+/).filter(Boolean).length < 40) {
    throw new Error("Transcription is too short for reliable question generation.");
  }
  const record: TranscriptRecord = {
    mediaId: item.mediaId,
    title: item.cleanTitle,
    skill: item.skill,
    transcript,
    model,
    createdAt: new Date().toISOString(),
  };
  writeJson(path.join(transcriptDir, `${item.mediaId}.json`), record);
  writeJson(path.join(mirrorFolder, "transcripts", `${item.mediaId}.json`), record);
  return record;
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
    input: `Repair the following invalid JSON into one valid JSON object. Keep the same content, but fix quotes, commas, arrays, and braces. Return JSON only, no markdown.\n\n${text.slice(0, 28000)}`,
    max_output_tokens: 3500,
  });
  return extractJson(response.output_text || "");
}

function generationPrompt(item: MediaItem, transcript: string) {
  const shared = `You are building original IELTS TRANG ANH practice content from a user-supplied audio lesson/test. Do not claim this is official Cambridge or official IELTS content. Use the transcript as evidence. Return valid JSON only.\n\nTitle: ${item.cleanTitle}\nDetected skill: ${item.skill}\nTranscript:\n${transcript.slice(0, 24000)}\n\nJSON shape:\n{\n  "topic": "short academic topic",\n  "subtopic": "specific focus",\n  "questions": [\n    {\n      "type": "IELTS question type id",\n      "typeLabel": "Human label",\n      "question": "student-facing prompt",\n      "answer": "correct/model answer",\n      "alternatives": ["accepted alternatives"],\n      "explanation": "detailed explanation tied to transcript/title",\n      "evidence": "short transcript evidence/paraphrase",\n      "passageTitle": "only for reading if useful",\n      "passage": "only for reading if useful",\n      "rubric": "rubric if writing/speaking",\n      "scoreRule": "marking rule"\n    }\n  ]\n}`;
  if (item.skill === "listening") {
    return `${shared}\n\nCreate 8 IELTS Listening objective questions from this audio. Use IELTS-style types only: note_completion, form_completion, sentence_completion, short_answer, multiple_choice, matching, table_completion, classification. Answers must be directly supported by the transcript. Use concise answer keys and accepted alternatives. Include exact evidence for every answer.`;
  }
  if (item.skill === "reading") {
    return `${shared}\n\nCreate 4 IELTS Reading strategy/practice questions based on the lesson title and transcript. Do not attach audio. If needed, create an original short academic passage derived from the lesson's ideas, then ask IELTS-style Reading questions: short_answer, sentence_completion, matching_information, true_false_not_given.`;
  }
  if (item.skill === "writing") {
    return `${shared}\n\nCreate 2 IELTS Writing practice tasks based on the title/transcript: one prompt and one model-answer review item if possible. Use IELTS Academic Writing when the title mentions graphs/charts/task 1, and IELTS Task 2 when the title mentions essay/task 2. Include a full model answer or scoring guidance and the four IELTS writing criteria. Do not attach audio.`;
  }
  return `${shared}\n\nCreate IELTS Speaking practice based on the title/transcript: Part 1 questions, one Part 2 cue card, and Part 3 follow-up questions. Include model answers and the four IELTS Speaking criteria. Do not attach audio.`;
}

async function generateQuestions(client: OpenAI, item: MediaItem, transcript: string) {
  const model = process.env.OPENAI_DEFAULT_MODEL || "gpt-5.5";
  const response = await client.responses.create({
    model,
    input: generationPrompt(item, transcript),
    max_output_tokens: 3500,
  });
  let parsed: { questions?: GeneratedQuestion[]; topic?: string; subtopic?: string };
  try {
    parsed = extractJson(response.output_text || "");
  } catch {
    parsed = await repairJson(client, model, response.output_text || "");
  }
  if (!parsed.questions?.length) throw new Error("Question generation returned no questions.");
  const topic = parsed.topic || skillTopic(item.skill);
  const subtopic = parsed.subtopic || item.cleanTitle.slice(0, 80);
  const questions = parsed.questions.slice(0, item.skill === "listening" ? 8 : 4).map((q, index): IELTSQuestion => ({
    id: `${skillPrefix(item.skill)}_TILT_${item.mediaId.replace("TILT_", "")}_${String(index + 1).padStart(2, "0")}`,
    skill: item.skill,
    level: "high",
    band: "7.0-7.5",
    type: normalizeType(item.skill, q.type),
    typeLabel: q.typeLabel || titleCase(normalizeType(item.skill, q.type)),
    topic,
    subtopic,
    question: q.question,
    passageTitle: item.skill === "reading" ? q.passageTitle || `${topic}: ${subtopic}` : undefined,
    passage: item.skill === "reading" ? q.passage || transcriptToReadingPassage(item.cleanTitle, transcript) : undefined,
    audioScript: item.skill === "listening" ? transcript : undefined,
    audioPath: item.skill === "listening" ? item.studentAudioPath || undefined : undefined,
    audioStatus: item.skill === "listening" ? "available" : undefined,
    answer: q.answer,
    alternatives: q.alternatives || [q.answer].filter(Boolean),
    explanation: q.explanation,
    blueprint: `${item.cleanTitle}. Evidence: ${q.evidence || "Transcript-supported practice item."}`,
    rubric: q.rubric || rubricForSkill(item.skill),
    pronunciationFocus: item.skill === "speaking" ? [topic, subtopic] : [],
    scoreRule: q.scoreRule || scoreRuleForSkill(item.skill),
    status: item.skill === "listening" ? "imported_audio_needs_teacher_review" : "imported_title_transcript_practice",
    sourcePack: "TheIELTSListeningTest_youtube_audio_import",
  }));
  const record: QuestionSetRecord = {
    mediaId: item.mediaId,
    title: item.cleanTitle,
    skill: item.skill,
    generatedAt: new Date().toISOString(),
    model,
    questions,
  };
  writeJson(path.join(questionSetDir, `${item.mediaId}.json`), record);
  writeJson(path.join(mirrorFolder, "question-sets", `${item.mediaId}.json`), record);
  return record;
}

function skillPrefix(skill: Skill) {
  return skill.toUpperCase();
}

function titleCase(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
}

function skillTopic(skill: Skill) {
  if (skill === "listening") return "IELTS Listening";
  if (skill === "reading") return "IELTS Reading";
  if (skill === "writing") return "IELTS Writing";
  return "IELTS Speaking";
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
  if (skill === "listening") return "short_answer";
  if (skill === "reading") return "short_answer";
  if (skill === "writing") return normalized.includes("task1") ? "academic_task1_table" : "task2_two_part_question";
  return normalized.includes("part2") ? "part2" : normalized.includes("part3") ? "part3" : "part1";
}

function rubricForSkill(skill: Skill) {
  if (skill === "writing") return "Task Achievement/Response; Coherence and Cohesion; Lexical Resource; Grammatical Range and Accuracy.";
  if (skill === "speaking") return "Fluency and Coherence; Lexical Resource; Grammatical Range and Accuracy; Pronunciation.";
  return "";
}

function scoreRuleForSkill(skill: Skill) {
  if (skill === "writing") return "Estimate IELTS-style band using the four writing criteria.";
  if (skill === "speaking") return "Estimate IELTS-style band using the four speaking criteria.";
  return "1 mark if the normalized answer matches the answer key or accepted alternatives.";
}

function transcriptToReadingPassage(title: string, transcript: string) {
  const sentences = transcript.replace(/\s+/g, " ").split(/(?<=[.!?])\s+/).filter(Boolean).slice(0, 12);
  const chunks = [sentences.slice(0, 3), sentences.slice(3, 6), sentences.slice(6, 9), sentences.slice(9, 12)];
  return chunks
    .filter((chunk) => chunk.length)
    .map((chunk, index) => `Paragraph ${String.fromCharCode(65 + index)}: ${chunk.join(" ")}`)
    .join("\n\n") || `Paragraph A: ${title}. This imported lesson is awaiting a stronger reading passage review.`;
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

async function processItems(items: MediaItem[]) {
  const scanOnly = hasFlag("scan-only");
  const all = hasFlag("all");
  const force = hasFlag("force");
  const skillFilter = arg("skill", "all");
  const maxAudioMb = Number(arg("max-audio-mb", process.env.AI_MAX_AUDIO_MB || "25"));
  const maxDurationSeconds = Number(arg("max-duration-seconds", "1390"));
  const start = Number(arg("start", "0")) || 0;
  const limit = Number(arg("limit", all ? "0" : "10"));
  const filtered = items
    .filter((item) => skillFilter === "all" || item.skill === skillFilter)
    .slice(start);
  const queue = limit > 0 ? filtered.slice(0, limit) : filtered;
  const report: ImportReport = {
    generatedAt: new Date().toISOString(),
    sourceFolder,
    outputFolder,
    mirrorFolder,
    scannedAudio: items.length,
    processedAudio: 0,
    importedQuestions: 0,
    bySkill: {
      listening: { media: 0, questions: 0 },
      reading: { media: 0, questions: 0 },
      writing: { media: 0, questions: 0 },
      speaking: { media: 0, questions: 0 },
    },
    skipped: [],
    failed: [],
    policy: "No fake transcripts are generated. Items require OpenAI transcription before question generation. Listening audio is exposed only for Listening-classified titles.",
  };

  if (scanOnly) {
    writeJson(reportPath, { ...report, processedAudio: 0, importedQuestions: readAllQuestionSets().length });
    writeJson(mirrorReportPath, { ...report, processedAudio: 0, importedQuestions: readAllQuestionSets().length });
    return report;
  }

  const client = openAIClient();
  for (const item of queue) {
    report.bySkill[item.skill].media += 1;
    const transcriptPath = path.join(transcriptDir, `${item.mediaId}.json`);
    const questionPath = path.join(questionSetDir, `${item.mediaId}.json`);
    if (!force && fs.existsSync(questionPath)) {
      const existing = normalizeQuestionSetAudio(readJson<QuestionSetRecord>(questionPath, {} as QuestionSetRecord), item);
      ensureListeningPublicAudioCopy(item);
      writeJson(questionPath, existing);
      writeJson(path.join(mirrorFolder, "question-sets", `${item.mediaId}.json`), existing);
      report.processedAudio += 1;
      report.bySkill[item.skill].questions += existing.questions?.length || 0;
      const allQuestions = readAllQuestionSets();
      writeJson(questionBankPath, {
        generatedAt: new Date().toISOString(),
        sourceFolder,
        totalQuestions: allQuestions.length,
        questions: allQuestions,
      });
      writeJson(mirrorQuestionBankPath, {
        generatedAt: new Date().toISOString(),
        sourceFolder,
        totalQuestions: allQuestions.length,
        questions: allQuestions,
      });
      continue;
    }
    if (item.sizeBytes > maxAudioMb * 1024 * 1024) {
      report.skipped.push({ mediaId: item.mediaId, fileName: item.fileName, reason: `File is larger than ${maxAudioMb} MB. Chunking is required before transcription.` });
      continue;
    }
    if (item.durationSeconds && item.durationSeconds > maxDurationSeconds) {
      report.skipped.push({ mediaId: item.mediaId, fileName: item.fileName, reason: `Audio duration is ${item.durationSeconds}s, above the ${maxDurationSeconds}s direct transcription limit. Chunking is required before transcription.` });
      continue;
    }
    try {
      const transcriptRecord = !force && fs.existsSync(transcriptPath)
        ? readJson<TranscriptRecord>(transcriptPath, {} as TranscriptRecord)
        : await transcribe(client, item);
      ensureListeningPublicAudioCopy(item);
      const generated = await generateQuestions(client, item, transcriptRecord.transcript);
      report.processedAudio += 1;
      report.bySkill[item.skill].questions += generated.questions.length;
      writeJson(questionBankPath, {
        generatedAt: new Date().toISOString(),
        sourceFolder,
        totalQuestions: readAllQuestionSets().length,
        questions: readAllQuestionSets(),
      });
      writeJson(mirrorQuestionBankPath, {
        generatedAt: new Date().toISOString(),
        sourceFolder,
        totalQuestions: readAllQuestionSets().length,
        questions: readAllQuestionSets(),
      });
      process.stdout.write(`imported ${item.mediaId} (${item.skill}) ${generated.questions.length} questions\n`);
    } catch (error) {
      report.failed.push({ mediaId: item.mediaId, fileName: item.fileName, error: error instanceof Error ? error.message : String(error) });
      process.stdout.write(`failed ${item.mediaId}: ${error instanceof Error ? error.message : String(error)}\n`);
    }
    report.importedQuestions = readAllQuestionSets().length;
    writeJson(reportPath, report);
    writeJson(mirrorReportPath, report);
  }
  report.importedQuestions = readAllQuestionSets().length;
  writeJson(reportPath, report);
  writeJson(mirrorReportPath, report);
  return report;
}

async function main() {
  ensureDirs();
  const items = await buildMediaIndex();
  const report = await processItems(items);
  console.log(JSON.stringify({ ok: report.failed.length === 0, ...report }, null, 2));
}

main().catch((error) => {
  console.error(JSON.stringify({ ok: false, error: error instanceof Error ? error.message : String(error) }, null, 2));
  process.exitCode = 1;
});
