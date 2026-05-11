import fs from "node:fs";
import path from "node:path";
import { rawScoreToEstimatedBand } from "@/modules/mock-test/mockTestEngine";

const disclaimer = "IELTS-style academic practice material. Not an official IELTS test.";
const sourcePack = "ielts_academic_reading_writing_speaking_pack_v1";
const packRoot = path.join(process.cwd(), "data", "imports", "ielts-academic-reading-writing-speaking-pack-v1");

type RawReadingTest = {
  id: string;
  code: string;
  title: string;
  module: string;
  skill: string;
  totalQuestions: number;
  passageCount: number;
  status: string;
  disclaimer: string;
  sourcePack: string;
};

type RawReadingPassage = {
  id: string;
  testCode: string;
  passageNumber: number;
  title: string;
  topic?: string;
  field?: string;
  passageText: string;
  paragraphs?: Record<string, string>;
};

type RawQuestion = {
  id: string;
  skill: string;
  level: string;
  band: string;
  type: string;
  typeLabel: string;
  topic: string;
  subtopic: string;
  question: string;
  passageTitle?: string;
  passage?: string;
  answer?: string;
  alternatives?: string[];
  explanation?: string;
  blueprint?: string;
  rubric?: string;
  status?: string;
  sourcePack?: string;
};

export type SafeReadingQuestion = {
  id: string;
  number: number;
  passageNumber: number;
  questionType: string;
  questionTypeLabel: string;
  prompt: string;
  options?: Array<{ value: string; label: string }>;
  instruction: string;
};

export type SafeReadingPassage = {
  id: string;
  passageNumber: number;
  title: string;
  topic?: string;
  passageText: string;
  paragraphs: Array<{ label: string; text: string }>;
};

export type SafeReadingAttempt = {
  test: {
    id: string;
    code: string;
    title: string;
    module: "academic";
    skill: "reading";
    totalQuestions: number;
    passageCount: number;
    disclaimer: string;
    sourcePack: string;
  };
  passages: SafeReadingPassage[];
  questions: SafeReadingQuestion[];
  timing: { recommendedMinutes: number };
  instructions: string[];
};

type ScoreInput = {
  testId: string;
  answers: Record<string, string>;
  timeSpentSeconds?: number;
};

export type ReadingScoreResult = {
  ok: true;
  testId: string;
  rawScore: number;
  total: number;
  estimatedBand: number;
  timeSpentSeconds: number | null;
  results: Array<{
    id: string;
    number: number;
    questionType: string;
    prompt: string;
    learnerAnswer: string;
    correct: boolean;
    correctAnswers: string[];
    explanation: string;
    passageReference: string;
  }>;
};

let testsCache: RawReadingTest[] | null = null;
let passagesCache: RawReadingPassage[] | null = null;
let questionsCache: RawQuestion[] | null = null;

function readJson<T>(fileName: string, key: string): T[] {
  const filePath = path.join(packRoot, fileName);
  if (!fs.existsSync(filePath)) return [];
  const parsed = JSON.parse(fs.readFileSync(filePath, "utf8")) as Record<string, unknown>;
  const value = parsed[key];
  return Array.isArray(value) ? (value as T[]) : [];
}

function getTests() {
  testsCache ??= readJson<RawReadingTest>("reading-tests.json", "tests");
  return testsCache;
}

function getPassages() {
  passagesCache ??= readJson<RawReadingPassage>("reading-passages.json", "passages");
  return passagesCache;
}

function getQuestions() {
  questionsCache ??= readJson<RawQuestion>("imported-question-bank.json", "questions").filter((item) => item.skill === "reading");
  return questionsCache;
}

function parseQuestionNumber(id: string) {
  const match = id.match(/_(\d{2})$/u);
  return match ? Number(match[1]) : 0;
}

function parsePassageNumber(question: RawQuestion) {
  const match = String(question.passageTitle || "").match(/Passage\s+(\d+)/iu);
  if (match) return Number(match[1]);
  const number = parseQuestionNumber(question.id);
  if (number <= 13) return 1;
  if (number <= 26) return 2;
  return 3;
}

function normalize(value: string) {
  return value.trim().replace(/\s+/gu, " ").replace(/[.,/#!$%^&*;:{}=\-_`~()]/gu, "").toLowerCase();
}

function cleanPrompt(value: string) {
  return value.replace(/^DRAFT\s+READING\s+PLAN\s*[—-]\s*/iu, "").replace(/\s*Evidence:\s*.*$/isu, "").trim();
}

function splitPromptAndOptions(question: string, type: string) {
  const lines = cleanPrompt(question).split(/\n+/u).map((line) => line.trim()).filter(Boolean);
  const explicitOptions = lines
    .map((line) => line.match(/^([A-D])(?:[).])\s+(.+)$/u))
    .filter((match): match is RegExpMatchArray => Boolean(match))
    .map((match) => ({ value: match[1], label: match[2].trim() }));
  if (explicitOptions.length >= 2) return { prompt: lines.filter((line) => !/^[A-D](?:[).])\s+/u.test(line)).join("\n"), options: explicitOptions };

  const headingOptions = lines
    .map((line) => line.match(/^([ivx]+)\.\s+(.+)$/iu))
    .filter((match): match is RegExpMatchArray => Boolean(match))
    .map((match) => ({ value: match[1].toLowerCase(), label: match[2].trim() }));
  if (headingOptions.length >= 2) return { prompt: lines.filter((line) => !/^[ivx]+\.\s+/iu.test(line)).join("\n") || "Choose the correct heading for the paragraph.", options: headingOptions };

  if (type.includes("true_false")) return { prompt: lines.join("\n"), options: ["TRUE", "FALSE", "NOT GIVEN"].map((value) => ({ value, label: value })) };
  if (type.includes("yes_no")) return { prompt: lines.join("\n"), options: ["YES", "NO", "NOT GIVEN"].map((value) => ({ value, label: value })) };
  if (type.includes("matching_information")) return { prompt: lines.join("\n"), options: ["A", "B", "C", "D", "E", "F"].map((value) => ({ value, label: `Paragraph ${value}` })) };
  if (type.includes("matching_features")) return { prompt: lines.join("\n"), options: ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"].map((value) => ({ value, label: value })) };
  return { prompt: lines.join("\n") };
}

function instructionFor(type: string) {
  if (type.includes("matching_headings")) return "Choose the correct heading from the list of headings.";
  if (type.includes("matching_information")) return "Which paragraph contains the following information? Write the correct letter.";
  if (type.includes("matching_features")) return "Match each statement with the correct option.";
  if (type.includes("true_false")) return "Write TRUE, FALSE or NOT GIVEN.";
  if (type.includes("yes_no")) return "Write YES, NO or NOT GIVEN.";
  if (type.includes("sentence_completion")) return "Complete the sentences below using words from the passage.";
  if (type.includes("summary_completion")) return "Complete the summary below using words from the passage.";
  if (type.includes("short_answer")) return "Answer the questions using words from the passage.";
  if (type.includes("multiple_choice")) return "Choose the correct letter, A, B, C or D.";
  return "Write your answer in the answer box.";
}

function safeQuestion(question: RawQuestion): SafeReadingQuestion {
  const number = parseQuestionNumber(question.id);
  const parsed = splitPromptAndOptions(question.question, question.type);
  return { id: question.id, number, passageNumber: parsePassageNumber(question), questionType: question.type, questionTypeLabel: question.typeLabel, prompt: parsed.prompt, options: parsed.options, instruction: instructionFor(question.type) };
}

function questionBelongsToTest(question: RawQuestion, testCode: string) {
  const token = testCode.replace(/-/gu, "_");
  return question.id.includes(testCode) || question.id.includes(token);
}

function safePassage(passage: RawReadingPassage): SafeReadingPassage {
  const paragraphs = passage.paragraphs && typeof passage.paragraphs === "object"
    ? Object.entries(passage.paragraphs).map(([label, text]) => ({ label, text: String(text) }))
    : passage.passageText.split(/\n\n+/u).map((text, index) => ({ label: String.fromCharCode(65 + index), text }));
  return { id: passage.id, passageNumber: passage.passageNumber, title: passage.title, topic: passage.topic, passageText: passage.passageText, paragraphs };
}

export function getReadingTestList(limit = 12) {
  return getTests().slice(0, limit).map((test) => ({ id: test.id, code: test.code, title: test.title, totalQuestions: test.totalQuestions, passageCount: test.passageCount, status: test.status, disclaimer }));
}

export function getSafeReadingAttempt(testId: string): SafeReadingAttempt | null {
  const decoded = decodeURIComponent(testId);
  const test = getTests().find((item) => item.id === decoded || item.code === decoded);
  if (!test || test.status !== "published") return null;
  const passages = getPassages().filter((passage) => passage.testCode === test.code).sort((a, b) => a.passageNumber - b.passageNumber);
  const questions = getQuestions().filter((question) => questionBelongsToTest(question, test.code)).sort((a, b) => parseQuestionNumber(a.id) - parseQuestionNumber(b.id));
  if (passages.length !== 3 || questions.length !== 40) return null;
  return {
    test: { id: test.id, code: test.code, title: test.title, module: "academic", skill: "reading", totalQuestions: 40, passageCount: 3, disclaimer, sourcePack },
    passages: passages.map(safePassage),
    questions: questions.map(safeQuestion),
    timing: { recommendedMinutes: 60 },
    instructions: ["You have 60 minutes to answer 40 questions.", "Write all answers in the answer sheet before submitting.", "Answer keys, explanations, and evidence are hidden until submission."],
  };
}

export function scoreReadingAttempt(input: ScoreInput): ReadingScoreResult | null {
  const attempt = getSafeReadingAttempt(input.testId);
  if (!attempt) return null;
  const internalQuestions = getQuestions().filter((question) => questionBelongsToTest(question, attempt.test.code)).sort((a, b) => parseQuestionNumber(a.id) - parseQuestionNumber(b.id));
  const results = internalQuestions.map((question) => {
    const number = parseQuestionNumber(question.id);
    const learnerAnswer = String(input.answers[String(number)] ?? input.answers[question.id] ?? "");
    const correctAnswers = [question.answer, ...(question.alternatives || [])].map((value) => String(value || "").trim()).filter(Boolean);
    const correct = correctAnswers.map(normalize).includes(normalize(learnerAnswer));
    return { id: question.id, number, questionType: question.type, prompt: safeQuestion(question).prompt, learnerAnswer, correct, correctAnswers, explanation: question.explanation || question.blueprint || "Review the relevant passage evidence.", passageReference: question.passageTitle || `Reading passage ${parsePassageNumber(question)}` };
  });
  const rawScore = results.filter((row) => row.correct).length;
  return { ok: true, testId: attempt.test.id, rawScore, total: results.length, estimatedBand: rawScoreToEstimatedBand("reading", rawScore), timeSpentSeconds: Number.isFinite(input.timeSpentSeconds) ? input.timeSpentSeconds ?? null : null, results };
}
