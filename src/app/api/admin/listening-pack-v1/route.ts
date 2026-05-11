import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";

const root = process.cwd();
const packRoot = path.join(root, "data", "imports", "ielts-academic-listening-pack-v1");
const testsPath = path.join(packRoot, "tests.json");
const sectionsPath = path.join(packRoot, "sections.json");
const questionsPath = path.join(packRoot, "imported-question-bank.json");

function readJson<T>(filePath: string, fallback: T): T {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const testId = url.searchParams.get("testId");
  const testsData = readJson<{ tests?: Array<Record<string, unknown>> }>(testsPath, { tests: [] });
  const sectionsData = readJson<{ sections?: Array<Record<string, unknown> & { testId?: string }> }>(sectionsPath, { sections: [] });
  const questionsData = readJson<{ questions?: Array<Record<string, unknown> & { topic?: string }> }>(questionsPath, { questions: [] });
  const tests = testsData.tests || [];
  const sections = sectionsData.sections || [];
  const questions = questionsData.questions || [];

  if (testId) {
    return NextResponse.json({
      ok: true,
      disclaimer: "IELTS-style academic practice material. Not an official IELTS test.",
      test: tests.find((test) => test.id === testId || test.code === testId) || null,
      sections: sections.filter((section) => section.testId === testId),
      questions: questions.filter((question) => question.topic === testId),
    });
  }

  return NextResponse.json({
    ok: true,
    disclaimer: "IELTS-style academic practice material. Not an official IELTS test.",
    summary: {
      tests: tests.length,
      sections: sections.length,
      questions: questions.length,
      audioFiles: fs.existsSync(path.join(root, "public", "imported", "ielts-academic-listening-pack-v1", "audio"))
        ? fs.readdirSync(path.join(root, "public", "imported", "ielts-academic-listening-pack-v1", "audio")).filter((name) => name.toLowerCase().endsWith(".mp3")).length
        : 0,
    },
    tests: tests.slice(0, 75).map((test) => ({
      id: test.id,
      title: test.title,
      status: test.status,
      totalQuestions: test.totalQuestions,
      disclaimer: test.disclaimer,
    })),
  });
}
