import { NextRequest, NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import {
  getMatchingFeaturesSet,
  getMatchingHeadingsSet,
  getMatchingInformationSet,
  getQuestionById,
  getQuestionReadiness,
  getQuestionSetById,
  getReadingAgreementSet,
  getSentenceCompletionSet,
} from "@/modules/question-bank/ieltsQuestionBank";

export const runtime = "nodejs";

type ScoreRow = {
  number: string;
  prompt: string;
  correctAnswers: string[];
  explanation: string;
};

function questionNumberFromId(id: string) {
  const match = id.match(/_(\d{2})$/);
  return match ? String(Number(match[1])) : "1";
}

function normalizeAnswer(value: string) {
  return value
    .trim()
    .replace(/\s+/gu, " ")
    .replace(/[.,/#!$%^&*;:{}=\-_`~()]/gu, "")
    .toLowerCase();
}

function cleanPrompt(value: string) {
  return value
    .replace(/^DRAFT\s+(READING|LISTENING|WRITING|SPEAKING)\s+PLAN\s*[—-]\s*/iu, "")
    .replace(/\s*Evidence:\s*.*$/isu, "")
    .replace(/\s+/gu, " ")
    .trim();
}

function answerList(answer: string, alternatives: string[]) {
  return [answer, ...alternatives].map((value) => String(value || "").trim()).filter(Boolean);
}

function buildScoreRows(questionId: string): ScoreRow[] {
  const item = getQuestionById(questionId);
  if (!item) return [];
  const questionSet = getQuestionSetById(questionId);
  if (questionSet.length > 1) {
    return questionSet.map((question) => ({
      number: questionNumberFromId(question.id),
      prompt: cleanPrompt(question.question),
      correctAnswers: answerList(question.answer, question.alternatives),
      explanation: question.explanation || question.blueprint || "Review the evidence and answer key explanation.",
    }));
  }

  const sentenceCompletionSet = getSentenceCompletionSet(questionId);
  if (sentenceCompletionSet) {
    return sentenceCompletionSet.sentences.map((sentence) => ({
      number: String(sentence.number),
      prompt: sentence.sentence,
      correctAnswers: [sentence.answer],
      explanation: `The answer must be taken from the passage and respect the word limit: ${sentenceCompletionSet.wordLimit}.`,
    }));
  }

  const matchingFeaturesSet = getMatchingFeaturesSet(questionId);
  if (matchingFeaturesSet) {
    return matchingFeaturesSet.statements.map((statement) => ({
      number: String(statement.number),
      prompt: statement.statement,
      correctAnswers: [statement.answer],
      explanation: "Match the statement to the option that is supported by the passage evidence.",
    }));
  }

  const matchingInformationSet = getMatchingInformationSet(questionId);
  if (matchingInformationSet) {
    return matchingInformationSet.statements.map((statement) => ({
      number: String(statement.number),
      prompt: statement.statement,
      correctAnswers: [statement.answer],
      explanation: "Scan the passage sections and choose the section containing the stated information.",
    }));
  }

  const matchingHeadingsSet = getMatchingHeadingsSet(questionId);
  if (matchingHeadingsSet) {
    return matchingHeadingsSet.sections.map((section, index) => ({
      number: String(index + 1),
      prompt: `Section ${section.section}`,
      correctAnswers: [section.answer],
      explanation: "The correct heading should capture the main idea of the whole section, not just one detail.",
    }));
  }

  const agreementSet = getReadingAgreementSet(questionId);
  if (agreementSet.length) {
    return agreementSet.map((statement, index) => ({
      number: String(index + 1),
      prompt: statement.question,
      correctAnswers: [statement.answer],
      explanation: "Check whether the statement agrees, contradicts, or is not stated in the text.",
    }));
  }

  return [{
    number: questionNumberFromId(item.id),
    prompt: cleanPrompt(item.question),
    correctAnswers: answerList(item.answer, item.alternatives),
    explanation: item.explanation || item.blueprint || "Review the evidence and answer key explanation.",
  }];
}

export async function POST(request: NextRequest) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => ({})) as {
    questionId?: string;
    answers?: Record<string, string>;
  };
  const questionId = decodeURIComponent(String(body.questionId || ""));
  const item = getQuestionById(questionId);
  if (!item) {
    return NextResponse.json({ ok: false, error: "Question not found." }, { status: 404 });
  }
  const readiness = getQuestionReadiness(item);
  if (!readiness.ready) {
    return NextResponse.json({ ok: false, error: "This question is not ready for student scoring." }, { status: 409 });
  }

  const answers = body.answers || {};
  const rows = buildScoreRows(questionId);
  const results = rows.map((row) => {
    const student = String(answers[row.number] || "");
    const accepted = row.correctAnswers.map(normalizeAnswer);
    return {
      ...row,
      student,
      correct: accepted.includes(normalizeAnswer(student)),
    };
  });

  return NextResponse.json({
    ok: true,
    score: results.filter((row) => row.correct).length,
    total: results.length,
    transcript: item.skill === "listening" ? item.audioScript || null : null,
    transcriptVisible: item.skill === "listening",
    visibilityReason: item.skill === "listening" ? "Transcript is released only after submission." : undefined,
    results,
  });
}
