import { getQuestionBankPage, getQuestionBankSummary } from "../src/modules/question-bank/ieltsQuestionBank";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const summary = getQuestionBankSummary();
assert(summary.readiness.totalScanned >= summary.totalQuestions, "Question bank summary should expose scanned and visible counts.");

const firstPage = getQuestionBankPage({ skill: "all", level: "all", page: 1, pageSize: 12 });
assert(firstPage.questions.length <= 12, "Question bank page must enforce page size.");
assert(firstPage.total >= firstPage.questions.length, "Question bank page should include total count.");

const readingPage = getQuestionBankPage({ skill: "reading", level: "all", page: 1, pageSize: 10 });
assert(readingPage.questions.every((item) => item.skill === "reading"), "Skill filter should only return Reading items.");

console.log("Question bank search/pagination checks passed.");
