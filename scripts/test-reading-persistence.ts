import { prisma } from "../src/lib/prisma";
import {
  getReadingAttemptPreSubmitDTO,
  getReadingAttemptReviewDTO,
  saveReadingDraftAnswers,
  startOrResumeReadingAttempt,
  submitReadingAttempt,
} from "../src/modules/reading/readingAttemptPersistence";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function assertNoLeak(value: unknown, path = "payload") {
  const forbidden = ["correctAnswers", "correctAnswer", "answerKey", "explanation", "verification", "reviewPayloadJson", "scoringResults"];
  if (!value || typeof value !== "object") return;
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    assert(!forbidden.some((word) => key.toLowerCase().includes(word.toLowerCase())), `${path}.${key} leaks protected review data`);
    assertNoLeak(nested, `${path}.${key}`);
  }
}

async function main() {
  const suffix = Date.now();
  const owner = await prisma.user.create({ data: { email: `codex-reading-owner-${suffix}@example.test`, name: "Codex Reading Owner", role: "student" } });
  const other = await prisma.user.create({ data: { email: `codex-reading-other-${suffix}@example.test`, name: "Codex Reading Other", role: "student" } });
  let attemptId = "";
  try {
    const started = await startOrResumeReadingAttempt({ userId: owner.id, testId: "RAT-0001" });
    assert(started.ok, "Reading attempt should start");
    attemptId = started.data.attemptId;
    assert(!started.data.resumed, "First attempt should not be resumed");

    const resumed = await startOrResumeReadingAttempt({ userId: owner.id, testId: "RAT-0001" });
    assert(resumed.ok && resumed.data.attemptId === attemptId && resumed.data.resumed, "Second start should resume in-progress attempt");

    const pre = await getReadingAttemptPreSubmitDTO({ userId: owner.id, attemptId });
    assert(pre.ok, "Owner should load pre-submit attempt");
    assert(pre.data.attempt.questions.length === 40, "Reading attempt should expose 40 questions");
    assertNoLeak(pre.data, "preSubmit");

    const stranger = await getReadingAttemptPreSubmitDTO({ userId: other.id, attemptId });
    assert(!stranger.ok, "Other user must not access owner attempt");

    const lockedBeforeSubmit = await getReadingAttemptReviewDTO({ userId: owner.id, attemptId });
    assert(!lockedBeforeSubmit.ok && lockedBeforeSubmit.code === "REVIEW_LOCKED", "Review must be locked before submit");

    const saved = await saveReadingDraftAnswers({ userId: owner.id, attemptId, answers: { "1": "A", "2": "B" }, timeSpentSeconds: 25 });
    assert(saved.ok && saved.data.saved === 2, "Draft answers should persist");

    const submitted = await submitReadingAttempt({ userId: owner.id, attemptId, answers: { "1": "A", "2": "B" }, timeSpentSeconds: 60 });
    assert(submitted.ok, "Submit should produce persisted review");
    assert(submitted.data.maxScore === 40, "Persisted score should have max 40");
    assert(submitted.data.review.results.length === 40, "Review should include 40 scored rows");

    const review = await getReadingAttemptReviewDTO({ userId: owner.id, attemptId });
    assert(review.ok && review.data.rawScore === submitted.data.rawScore, "Review should load persisted score");
  } finally {
    if (attemptId) {
      await prisma.attemptAnswer.deleteMany({ where: { attemptId } });
      await prisma.studentAttempt.deleteMany({ where: { id: attemptId } });
    }
    await prisma.user.deleteMany({ where: { id: { in: [owner.id, other.id] } } });
    await prisma.$disconnect();
  }
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
