import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHero } from "@/components/PageHero";
import { getServerUserId } from "@/lib/auth/serverRole";
import { getReadingAttemptReviewDTO } from "@/modules/reading/readingAttemptPersistence";

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}m ${rest}s`;
}

export default async function ReadingReviewPage({ params }: { params: { testId: string; attemptId: string } }) {
  const userId = getServerUserId();
  if (!userId) redirect(`/login?next=${encodeURIComponent(`/practice/reading/${params.testId}/review/${params.attemptId}`)}`);
  const result = await getReadingAttemptReviewDTO({ userId, attemptId: params.attemptId });
  if (!result.ok) {
    if (result.code === "REVIEW_LOCKED") redirect(`/practice/reading/${params.testId}/attempt/${params.attemptId}`);
    notFound();
  }
  const data = result.data;
  if (data.testCode !== params.testId) redirect(`/practice/reading/${encodeURIComponent(data.testCode)}/review/${params.attemptId}`);
  return (
    <>
      <PageHero
        kicker="IELTS Academic Reading review"
        title={`${data.testCode} review`}
        description="Review unlocks only after a persisted Reading attempt is submitted. Correct answers and explanations are shown here, not during the test attempt."
        aside={<p>Score: {data.rawScore}/{data.maxScore} - Practice band estimate: {data.estimatedBand}</p>}
      >
        <div className="btn-row">
          <Link className="button" href="/practice/reading">Back to Reading practice</Link>
          <Link className="button secondary" href={`/practice/reading/${encodeURIComponent(data.testCode)}/start`}>Start another attempt</Link>
        </div>
      </PageHero>
      <section className="grid grid-3">
        <article className="metric-card"><span>Raw score</span><strong>{data.rawScore}/{data.maxScore}</strong><p>Objective Reading questions.</p></article>
        <article className="metric-card"><span>Band estimate</span><strong>{data.estimatedBand}</strong><p>Practice estimate, not an official IELTS score.</p></article>
        <article className="metric-card"><span>Time spent</span><strong>{formatDuration(data.timeSpentSeconds)}</strong><p>Saved with the attempt.</p></article>
      </section>
      <section className="panel">
        <h2>Question review</h2>
        <ol className="reading-review-list">
          {data.review.results.map((row) => (
            <li className={row.correct ? "correct" : "incorrect"} key={row.id}>
              <strong>Question {row.number}: {row.correct ? "Correct" : "Review needed"}</strong>
              <span>Your answer: {row.learnerAnswer || "(blank)"}</span>
              <span>Accepted: {row.correctAnswers.join(" / ")}</span>
              <p>{row.explanation}</p>
              <small>{row.passageReference}</small>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
