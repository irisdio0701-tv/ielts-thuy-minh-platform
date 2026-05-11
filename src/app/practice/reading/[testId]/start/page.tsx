import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHero } from "@/components/PageHero";
import { getSafeReadingAttempt } from "@/modules/reading/readingAttemptPack";
import { ReadingStartButton } from "./ReadingStartButton";

export default function ReadingTestStartPage({ params }: { params: { testId: string } }) {
  const attempt = getSafeReadingAttempt(params.testId);
  if (!attempt) notFound();
  return (
    <>
      <PageHero
        kicker="IELTS Academic Reading"
        title={`${attempt.test.title} - Start`}
        description="This starts a timed, exam-style Reading attempt with answer keys and explanations locked until submission. Your in-progress attempt is saved to your account."
        aside={<p>{attempt.test.disclaimer}</p>}
      >
        <div className="btn-row">
          <ReadingStartButton testCode={attempt.test.code} />
          <Link className="button secondary" href="/practice/reading">Back to Reading practice</Link>
        </div>
      </PageHero>
      <section className="grid grid-3">
        <article className="metric-card"><span>Passages</span><strong>{attempt.passages.length}</strong><p>Academic passages with paragraph labels.</p></article>
        <article className="metric-card"><span>Questions</span><strong>{attempt.questions.length}</strong><p>Objective Reading questions.</p></article>
        <article className="metric-card"><span>Timer</span><strong>{attempt.timing.recommendedMinutes}</strong><p>Minutes recommended.</p></article>
      </section>
      <section className="panel"><h2>Before you start</h2><ul>{attempt.instructions.map((instruction) => <li key={instruction}>{instruction}</li>)}</ul><p>Review material unlocks only after you submit your answers.</p></section>
    </>
  );
}
