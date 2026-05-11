import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const packRoot = path.join(root, "data", "imports", "ielts-academic-reading-writing-speaking-pack-v1");
const outputPath = path.join(packRoot, "admin-preview.json");

function readJson<T>(filePath: string, fallback: T): T {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
}

function truncate(value: unknown, max = 1600) {
  const text = typeof value === "string" ? value : "";
  return text.length > max ? `${text.slice(0, max)}...` : text;
}

const readingPassages = readJson<{ passages?: Array<{ title?: string; passageText?: string; testCode?: string }> }>(
  path.join(packRoot, "reading-passages.json"),
  { passages: [] },
);
const task1 = readJson<{
  tasks?: Array<{
    code?: string;
    prompt_transcript?: string;
    public_visuals?: { png?: string; svg?: string };
    answer_key?: { model_answer?: string };
  }>;
}>(path.join(packRoot, "writing-task1.json"), { tasks: [] });
const task2 = readJson<{
  tasks?: Array<{ code?: string; prompt_transcript?: string; answer_key?: { model_answer?: string } }>;
}>(path.join(packRoot, "writing-task2.json"), { tasks: [] });
const speakingTopics = readJson<{ topics?: unknown[] }>(path.join(packRoot, "speaking-topics.json"), { topics: [] });
const speakingQuestions = readJson<{
  questions?: Array<{ question_code?: string; question_transcript?: string; answer_key?: { sample_answer?: string }; ielts_part_mapping?: string }>;
}>(path.join(packRoot, "speaking-questions.json"), { questions: [] });

const firstReading = readingPassages.passages?.[0];
const firstTask1 = task1.tasks?.[0];
const firstTask2 = task2.tasks?.[0];
const firstSpeaking = speakingQuestions.questions?.[0];

const preview = {
  generatedAt: new Date().toISOString(),
  reading: {
    passagesCount: readingPassages.passages?.length || 0,
    first: firstReading
      ? {
          title: firstReading.title || "",
          testCode: firstReading.testCode || "",
          passageText: truncate(firstReading.passageText, 1600),
        }
      : null,
  },
  writingTask1: {
    first: firstTask1
      ? {
          code: firstTask1.code || "",
          promptTranscript: truncate(firstTask1.prompt_transcript, 900),
          publicVisuals: firstTask1.public_visuals || {},
          modelAnswer: truncate(firstTask1.answer_key?.model_answer, 1400),
        }
      : null,
  },
  writingTask2: {
    first: firstTask2
      ? {
          code: firstTask2.code || "",
          promptTranscript: truncate(firstTask2.prompt_transcript, 1000),
          modelAnswer: truncate(firstTask2.answer_key?.model_answer, 1400),
        }
      : null,
  },
  speaking: {
    topicsCount: speakingTopics.topics?.length || 0,
    first: firstSpeaking
      ? {
          partMapping: firstSpeaking.ielts_part_mapping || "",
          questionTranscript: truncate(firstSpeaking.question_transcript, 900),
          sampleAnswer: truncate(firstSpeaking.answer_key?.sample_answer, 1400),
        }
      : null,
  },
};

fs.writeFileSync(outputPath, `${JSON.stringify(preview, null, 2)}\n`, "utf8");
console.log(`Wrote ${path.relative(root, outputPath)}`);
