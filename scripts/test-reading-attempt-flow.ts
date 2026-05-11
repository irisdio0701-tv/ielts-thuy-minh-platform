import { getReadingTestList, getSafeReadingAttempt, scoreReadingAttempt } from "../src/modules/reading/readingAttemptPack";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function walkKeys(value: unknown, keys = new Set<string>()) {
  if (!value || typeof value !== "object") return keys;
  if (Array.isArray(value)) {
    value.forEach((item) => walkKeys(item, keys));
    return keys;
  }
  Object.entries(value as Record<string, unknown>).forEach(([key, child]) => {
    keys.add(key);
    walkKeys(child, keys);
  });
  return keys;
}

const [firstTest] = getReadingTestList(1);
assert(firstTest, "Expected at least one Reading test.");
const attempt = getSafeReadingAttempt(firstTest.code);
assert(attempt, "Expected safe Reading attempt data.");
assert(attempt.passages.length === 3, "Reading attempt must contain 3 passages.");
assert(attempt.questions.length === 40, "Reading attempt must contain 40 questions.");

const forbiddenPreSubmitKeys = ["answer", "answerKey", "correctAnswer", "correctAnswers", "explanation", "blueprint", "rubric", "audit", "verification", "verificationEvidence", "modelAnswer", "transcript"];
const safeKeys = walkKeys(attempt);
const leaked = forbiddenPreSubmitKeys.filter((key) => safeKeys.has(key));
assert(leaked.length === 0, `Pre-submit Reading attempt leaked forbidden keys: ${leaked.join(", ")}`);

const blankScore = scoreReadingAttempt({ testId: firstTest.code, answers: {}, timeSpentSeconds: 12 });
assert(blankScore, "Expected Reading scoring result.");
assert(blankScore.total === 40, "Reading scoring must score 40 questions.");
assert(Array.isArray(blankScore.results), "Reading review must return result rows after submit.");
assert(blankScore.results[0]?.correctAnswers?.length > 0, "Reading review should unlock correct answers after submit.");
assert(typeof blankScore.results[0]?.explanation === "string", "Reading review should unlock explanations after submit.");

const firstCorrect = blankScore.results[0].correctAnswers[0];
const oneCorrect = scoreReadingAttempt({ testId: firstTest.code, answers: { "1": firstCorrect }, timeSpentSeconds: 30 });
assert(oneCorrect?.results[0]?.correct === true, "Server-side Reading scoring should mark a correct answer as correct.");
console.log("Reading attempt flow guard passed.");