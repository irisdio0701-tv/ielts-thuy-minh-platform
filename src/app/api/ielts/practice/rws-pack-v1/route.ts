import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";

const root = process.cwd();
const packRoot = path.join(root, "data", "imports", "ielts-academic-reading-writing-speaking-pack-v1");
const disclaimer = "IELTS-style academic practice material. Not an official IELTS test.";
type BankQuestion = Record<string, unknown> & { id?: string; skill?: string; topic?: string };

let cachedQuestions: BankQuestion[] | null = null;
let cachedValidation: { counts?: Record<string, number> } | null = null;

function readJson<T>(filePath: string, fallback: T): T {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
}

function getValidation() {
  if (!cachedValidation) {
    cachedValidation = readJson<{ counts?: Record<string, number> }>(
      path.join(packRoot, "validation-summary.json"),
      { counts: {} },
    );
  }
  return cachedValidation;
}

function getQuestions() {
  if (!cachedQuestions) {
    cachedQuestions = readJson<{ questions?: BankQuestion[] }>(
      path.join(packRoot, "imported-question-bank.json"),
      { questions: [] },
    ).questions || [];
  }
  return cachedQuestions;
}

function buildSummary() {
  const counts = getValidation().counts || {};
  return {
    totalAvailable: (counts.readingQuestions || 0) + (counts.writingTask1 || 0) + (counts.writingTask2 || 0) + (counts.speakingQuestions || 0),
    reading: counts.readingQuestions || 0,
    writing: (counts.writingTask1 || 0) + (counts.writingTask2 || 0),
    speaking: counts.speakingQuestions || 0,
  };
}

function sanitizeQuestion(item: Record<string, unknown>, detail = false) {
  const question = {
    id: item.id,
    skill: item.skill,
    level: item.level,
    band: item.band,
    type: item.type,
    typeLabel: item.typeLabel,
    topic: item.topic,
    subtopic: item.subtopic,
    question: item.question,
    passageTitle: item.passageTitle,
    status: item.status,
    sourcePack: item.sourcePack,
    disclaimer,
  };
  if (!detail) return question;
  return {
    ...question,
    passage: item.passage,
    visualPathPng: item.visualPathPng,
    visualPathSvg: item.visualPathSvg,
  };
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const skill = url.searchParams.get("skill");
  const id = url.searchParams.get("id") || url.searchParams.get("code");
  const summaryOnly = url.searchParams.get("summaryOnly") === "true";
  const page = Math.max(1, Number(url.searchParams.get("page") || 1));
  const pageSize = Math.max(1, Math.min(50, Number(url.searchParams.get("pageSize") || url.searchParams.get("limit") || 24)));
  const summary = buildSummary();

  if (summaryOnly) {
    return NextResponse.json({
      ok: true,
      disclaimer,
      sourcePack: "ielts_academic_reading_writing_speaking_pack_v1",
      policy: "Summary-only response. Use page/pageSize for lightweight lists or id=<questionId>&detail=true for one detail record.",
      summary,
      questions: [],
    });
  }

  const questions = getQuestions().filter((item) => !skill || item.skill === skill);

  if (id) {
    const item = questions.find((question) => question.id === id || String(question.id || "").includes(id));
    return NextResponse.json({
      ok: Boolean(item),
      disclaimer,
      sourcePack: "ielts_academic_reading_writing_speaking_pack_v1",
      policy: "Learner detail is sanitized. It still does not expose answer keys, model answers, sample responses, or verification evidence.",
      question: item ? sanitizeQuestion(item, true) : null,
    }, { status: item ? 200 : 404 });
  }

  const start = (page - 1) * pageSize;
  const pageQuestions = questions.slice(start, start + pageSize);

  return NextResponse.json({
    ok: true,
    disclaimer,
    sourcePack: "ielts_academic_reading_writing_speaking_pack_v1",
    policy: "Learner endpoint is sanitized. It does not expose answer keys, model answers, sample responses, or verification evidence.",
    summary,
    pagination: {
      page,
      pageSize,
      returned: pageQuestions.length,
      totalFiltered: questions.length,
      hasMore: start + pageQuestions.length < questions.length,
    },
    questions: pageQuestions.map((item) => sanitizeQuestion(item, false)),
  });
}
