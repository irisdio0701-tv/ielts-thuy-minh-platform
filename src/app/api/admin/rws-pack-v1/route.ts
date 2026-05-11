import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";

const root = process.cwd();
const packRoot = path.join(root, "data", "imports", "ielts-academic-reading-writing-speaking-pack-v1");
const disclaimer = "IELTS-style academic practice material. Not an official IELTS test.";

type ReadingTest = Record<string, unknown> & { id?: string; code?: string };
type ReadingPassage = Record<string, unknown> & { testCode?: string };
type WritingTask = Record<string, unknown> & { code?: string };
type SpeakingTopic = Record<string, unknown> & { code?: string };
type SpeakingQuestion = Record<string, unknown> & { question_code?: string; topic_code?: string };
type ImportedQuestion = Record<string, unknown> & { skill?: string; id?: string; topic?: string };

let validationCache: Record<string, unknown> | null = null;
let questionsCache: ImportedQuestion[] | null = null;

function readJson<T>(filePath: string, fallback: T): T {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
}

function getValidation() {
  if (!validationCache) {
    validationCache = readJson<Record<string, unknown>>(path.join(packRoot, "validation-summary.json"), {});
  }
  return validationCache;
}

function getQuestions() {
  if (!questionsCache) {
    questionsCache = readJson<{ questions?: ImportedQuestion[] }>(
      path.join(packRoot, "imported-question-bank.json"),
      { questions: [] },
    ).questions || [];
  }
  return questionsCache;
}

function getSummary(validation: Record<string, unknown>) {
  const counts = (validation as { counts?: Record<string, number> }).counts || {};
  return {
    totalImportedQuestions: (counts.readingQuestions || 0) + (counts.writingTask1 || 0) + (counts.writingTask2 || 0) + (counts.speakingQuestions || 0),
    readingQuestions: counts.readingQuestions || 0,
    writingItems: (counts.writingTask1 || 0) + (counts.writingTask2 || 0),
    speakingQuestions: counts.speakingQuestions || 0,
    readingTests: counts.readingTests || 0,
    readingPassages: counts.readingPassages || 0,
    writingTask1: counts.writingTask1 || 0,
    writingTask2: counts.writingTask2 || 0,
    speakingTopics: counts.speakingTopics || 0,
    speakingRawQuestions: counts.speakingQuestions || 0,
  };
}

export async function GET(request: Request) {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const skill = url.searchParams.get("skill");
  const code = url.searchParams.get("code");
  const includeQuestions = url.searchParams.get("includeQuestions") === "true";
  const limit = Math.max(1, Math.min(100, Number(url.searchParams.get("limit") || 25)));
  const validation = getValidation();
  const summary = getSummary(validation);

  if (!code) {
    const questions = includeQuestions ? getQuestions() : [];
    const filtered = skill ? questions.filter((item) => item.skill === skill) : questions;

    return NextResponse.json({
      ok: true,
      disclaimer,
      sourcePack: "ielts_academic_reading_writing_speaking_pack_v1",
      summary,
      validation,
      questions: includeQuestions ? filtered.slice(0, limit) : [],
      questionsPolicy: includeQuestions
        ? `Returning at most ${limit} full admin question records because includeQuestions=true.`
        : "Question payload omitted by default for speed. Pass includeQuestions=true&limit=25 for a small sample or code=<id> for detail.",
    });
  }

  const readingTests = readJson<{ tests?: ReadingTest[] }>(path.join(packRoot, "reading-tests.json"), { tests: [] });
  const readingPassages = readJson<{ passages?: ReadingPassage[] }>(path.join(packRoot, "reading-passages.json"), { passages: [] });
  const task1 = readJson<{ tasks?: WritingTask[] }>(path.join(packRoot, "writing-task1.json"), { tasks: [] });
  const task2 = readJson<{ tasks?: WritingTask[] }>(path.join(packRoot, "writing-task2.json"), { tasks: [] });
  const speakingTopics = readJson<{ topics?: SpeakingTopic[] }>(path.join(packRoot, "speaking-topics.json"), { topics: [] });
  const speakingQuestions = readJson<{ questions?: SpeakingQuestion[] }>(path.join(packRoot, "speaking-questions.json"), { questions: [] });
  const questions = getQuestions();

  return NextResponse.json({
    ok: true,
    disclaimer,
    code,
    summary,
    readingTest: (readingTests.tests || []).find((item) => item.id === code || item.code === code) || null,
    readingPassages: (readingPassages.passages || []).filter((item) => item.testCode === code),
    task1: (task1.tasks || []).find((item) => item.code === code) || null,
    task2: (task2.tasks || []).find((item) => item.code === code) || null,
    speakingTopic: (speakingTopics.topics || []).find((item) => item.code === code) || null,
    speakingQuestions: (speakingQuestions.questions || []).filter((item) => item.topic_code === code || item.question_code === code),
    importedQuestions: questions.filter((item) => item.topic === code || item.id === code || String(item.id || "").includes(code)),
  });
}

