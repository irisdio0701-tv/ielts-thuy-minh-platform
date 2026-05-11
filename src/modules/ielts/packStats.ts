import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const importsRoot = path.join(root, "data", "imports");

type Counts = Record<string, number>;

function readJson<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
  } catch {
    return fallback;
  }
}

function validationCounts(packDirectory: string) {
  return readJson<{ counts?: Counts }>(path.join(importsRoot, packDirectory, "validation-summary.json"), { counts: {} }).counts || {};
}

export function getAcademicPracticePackStats() {
  const rws = validationCounts("ielts-academic-reading-writing-speaking-pack-v1");
  const listening = validationCounts("ielts-academic-listening-pack-v1");
  const readingQuestions = rws.readingQuestions || 0;
  const writingTasks = (rws.writingTask1 || 0) + (rws.writingTask2 || 0);
  const speakingQuestions = rws.speakingQuestions || 0;
  const listeningQuestions = listening.questions || 0;
  const validatedImportTotal = readingQuestions + writingTasks + speakingQuestions + listeningQuestions;

  return {
    disclaimer: "IELTS-style academic practice material. Not an official IELTS test.",
    validatedImportTotal,
    readingQuestions,
    writingTasks,
    speakingQuestions,
    listeningQuestions,
    listeningAudioFiles: listening.audioFiles || 0,
    listeningSections: listening.sections || 0,
    rwsPackReady: Boolean(readingQuestions && writingTasks && speakingQuestions),
    listeningNeedsAudioReview: true,
    countLabel: "Validated import counts, not official IELTS content counts and not a score guarantee.",
  };
}
