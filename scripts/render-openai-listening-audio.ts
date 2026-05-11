import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import OpenAI from "openai";
import { parseBuffer } from "music-metadata";

type IELTSQuestion = {
  id: string;
  skill: string;
  level?: string;
  band?: string;
  type?: string;
  typeLabel?: string;
  topic?: string;
  subtopic?: string;
  question?: string;
  answer?: string;
  alternatives?: string[];
  explanation?: string;
  blueprint?: string;
  audioScript?: string;
};

type ManifestEntry = {
  questionId: string;
  audioPath: string;
  transcript: string;
  provider: "openai";
  transcriptModel: string;
  ttsModel: string;
  voice: string;
  mimeType: string;
  sizeBytes: number;
  checksum: string;
  durationSeconds: number | null;
  bitrate: number | null;
  renderedAt: string;
};

type RenderReport = {
  generatedAt: string;
  mode: string;
  totalListeningQuestions: number;
  attempted: number;
  rendered: number;
  skippedExisting: number;
  failed: number;
  failedItems: Array<{ id: string; error: string }>;
  outputDir: string;
  manifestPath: string;
  dryRun: boolean;
};

const root = process.cwd();
const questionBankPath = path.join(root, "data", "question-bank", "ielts-question-bank.json");
const publicAudioDir = path.join(root, "public", "generated", "listening", "audio");
const manifestPath = path.join(root, "data", "question-bank", "listening-audio-manifest.json");
const reportsDir = path.join(root, "reports");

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

function arg(name: string, fallback?: string) {
  const prefix = `--${name}=`;
  const found = process.argv.find((item) => item.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

function hasFlag(name: string) {
  return process.argv.includes(`--${name}`);
}

function safeSlug(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase();
}

function readQuestions(): IELTSQuestion[] {
  const raw = JSON.parse(fs.readFileSync(questionBankPath, "utf8"));
  const questions: IELTSQuestion[] = Array.isArray(raw.questions) ? raw.questions : [];
  return questions.filter((item: IELTSQuestion) => item.skill === "listening");
}

function readManifest(): Record<string, ManifestEntry> {
  if (!fs.existsSync(manifestPath)) return {};
  return JSON.parse(fs.readFileSync(manifestPath, "utf8"));
}

function writeManifest(manifest: Record<string, ManifestEntry>) {
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
}

function buildTemplateTranscript(q: IELTSQuestion) {
  if (process.env.AUDIO_RENDER_MODE === "production" || process.env.OPENAI_MODE === "production") {
    throw new Error("Template transcript generation is forbidden in production audio rendering. Use GPT-generated original scripts.");
  }
  const section = String(q.blueprint || q.question || "").match(/Section\s+(\d)/i)?.[1] || "2";
  const topic = q.topic || "an IELTS topic";
  const subtopic = q.subtopic || "the main issue";
  const answer = q.answer || "the answer";
  const distractor = q.type === "multiple_choice" ? "option B" : q.type?.includes("labelling") ? "Zone 2" : "overall cost";
  return `You will hear Section ${section} of an IELTS Listening practice recording. The speaker is discussing ${topic}, with particular attention to ${subtopic}. At first, the speaker mentions ${distractor}, but this is not the final answer. After giving an example and clarifying the point, the speaker confirms that the correct answer is ${answer}. The speaker then paraphrases the idea by explaining how ${subtopic} affects planning, decisions, and practical outcomes in ${topic}. Listen carefully for the final confirmed detail rather than the first similar phrase.`;
}

async function generateTranscript(client: OpenAI, q: IELTSQuestion, model: string) {
  if (!hasFlag("regenerate-transcript") && q.audioScript && q.audioScript.trim().length > 180) return q.audioScript.trim();
  if (hasFlag("template-only")) return buildTemplateTranscript(q);
  const prompt = `Create an original IELTS Listening audio script for one practice item. Do not copy official IELTS or Cambridge material. Do not write a generic template. Write the actual listening script that a student would hear.\n\nRequirements:\n- 180 to 260 words.\n- Natural IELTS-style pacing and context.\n- Use realistic speaker labels when appropriate, for example Tutor:, Student:, Lecturer:, Advisor:, or Guide:.\n- Include one plausible distractor before the correct answer.\n- Clearly support the answer key in the script without saying "the correct answer is".\n- Match the task type and section.\n- Return only the script text, no markdown.\n\nQuestion ID: ${q.id}\nTask type: ${q.typeLabel || q.type}\nTopic: ${q.topic}\nSubtopic: ${q.subtopic}\nQuestion: ${q.question}\nExpected answer key: ${q.answer}\nAccepted alternatives: ${(q.alternatives || []).join(" / ")}\nBlueprint: ${q.blueprint || ""}`;
  const response = await client.responses.create({
    model,
    input: prompt,
    max_output_tokens: 900,
  });
  const transcript = response.output_text?.trim() || "";
  if (transcript.length < 500) {
    throw new Error(`Generated transcript is too short for ${q.id}. Re-run with a stronger model or inspect the prompt.`);
  }
  return transcript;
}

async function renderTts(client: OpenAI, transcript: string, model: string, voice: string) {
  const response = await client.audio.speech.create({
    model,
    voice,
    input: transcript,
    response_format: "mp3",
  });
  const buffer = Buffer.from(await response.arrayBuffer());
  if (!buffer.length) throw new Error("OpenAI TTS returned an empty MP3.");
  return buffer;
}

async function metadata(buffer: Buffer) {
  try {
    const parsed = await parseBuffer(buffer, "audio/mpeg");
    return {
      durationSeconds: parsed.format.duration ? Math.round(parsed.format.duration) : null,
      bitrate: parsed.format.bitrate ? Math.round(parsed.format.bitrate) : null,
    };
  } catch {
    return { durationSeconds: null, bitrate: null };
  }
}

async function main() {
  loadEnv();
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY is missing. Add it to your production environment variables.");
  const transcriptModel = process.env.OPENAI_DEFAULT_MODEL || "gpt-5.5";
  const ttsModel = process.env.OPENAI_TTS_MODEL || "gpt-4o-mini-tts";
  const voice = process.env.OPENAI_TTS_VOICE || "marin";
  const dryRun = hasFlag("dry-run");
  const all = hasFlag("all");
  const confirmCost = hasFlag("confirm-cost");
  const force = hasFlag("force");
  const id = arg("id") || arg("questionId");
  const missingOnly = hasFlag("missing-only");
  const limit = Number(arg("limit", all ? "0" : "10"));
  const start = Math.max(0, Number(arg("start", "0")) || 0);

  const listening = readQuestions();
  const manifest = readManifest();
  let queue: IELTSQuestion[] = id
    ? listening.filter((question: IELTSQuestion) => question.id === id)
    : listening.slice(start);
  if (missingOnly) queue = queue.filter((question) => !manifest[question.id]);
  if (all && !confirmCost && !dryRun) {
    throw new Error("Refusing full audio render without --confirm-cost. Run --dry-run first, then use --all --confirm-cost when you accept OpenAI usage cost.");
  }
  if (Number.isFinite(limit) && limit > 0) queue = queue.slice(0, limit);

  fs.mkdirSync(publicAudioDir, { recursive: true });
  fs.mkdirSync(reportsDir, { recursive: true });
  const client = new OpenAI({ apiKey, baseURL: process.env.OPENAI_BASE_URL || undefined, timeout: Number(process.env.OPENAI_TIMEOUT_MS || 60000), maxRetries: Number(process.env.OPENAI_MAX_RETRIES || 2) });
  const report: RenderReport = {
    generatedAt: new Date().toISOString(),
    mode: all ? "all" : id ? "single" : "limited",
    totalListeningQuestions: listening.length,
    attempted: queue.length,
    rendered: 0,
    skippedExisting: 0,
    failed: 0,
    failedItems: [],
    outputDir: publicAudioDir,
    manifestPath,
    dryRun,
  };

  const concurrency = Math.max(1, Math.min(Number(arg("concurrency", "4")) || 4, 12));
  let cursor = 0;
  async function renderOne(q: IELTSQuestion) {
    const filename = `${safeSlug(q.id)}.mp3`;
    const diskPath = path.join(publicAudioDir, filename);
    const audioPath = `/generated/listening/audio/${filename}`;
    if (!force && fs.existsSync(diskPath) && manifest[q.id]) {
      report.skippedExisting += 1;
      return;
    }
    try {
      const transcript = await generateTranscript(client, q, transcriptModel);
      if (dryRun) {
        report.rendered += 1;
        return;
      }
      const buffer = await renderTts(client, transcript, ttsModel, voice);
      fs.writeFileSync(diskPath, buffer);
      const meta = await metadata(buffer);
      manifest[q.id] = {
        questionId: q.id,
        audioPath,
        transcript,
        provider: "openai",
        transcriptModel,
        ttsModel,
        voice,
        mimeType: "audio/mpeg",
        sizeBytes: buffer.length,
        checksum: crypto.createHash("sha256").update(buffer).digest("hex"),
        durationSeconds: meta.durationSeconds,
        bitrate: meta.bitrate,
        renderedAt: new Date().toISOString(),
      };
      writeManifest(manifest);
      report.rendered += 1;
      process.stdout.write(`rendered ${q.id} -> ${audioPath}\n`);
    } catch (error) {
      report.failed += 1;
      report.failedItems.push({ id: q.id, error: error instanceof Error ? error.message : String(error) });
      process.stdout.write(`failed ${q.id}: ${error instanceof Error ? error.message : String(error)}\n`);
    }
  }

  async function worker() {
    while (cursor < queue.length) {
      const q = queue[cursor++];
      await renderOne(q);
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, () => worker()));

  const reportPath = path.join(reportsDir, `listening-audio-render-report-${Date.now()}.json`);
  const failedIdsPath = path.join(root, "data", "question-bank", "listening-audio-failed-ids.json");
  fs.writeFileSync(failedIdsPath, JSON.stringify(report.failedItems.map((item) => item.id), null, 2));
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ ok: report.failed === 0, reportPath, ...report }, null, 2));
}

main().catch((error) => {
  console.error(JSON.stringify({ ok: false, error: error instanceof Error ? error.message : String(error) }, null, 2));
  process.exit(1);
});
