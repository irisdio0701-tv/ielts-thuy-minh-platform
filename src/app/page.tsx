import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import { MetricCard } from "@/components/Metrics";
import { getAcademicPracticePackStats } from "@/modules/ielts/packStats";

export default function HomePage() {
  const stats = getAcademicPracticePackStats();

  return (
    <>
      <PageHero
        kicker="IELTS THÙY MINH"
        title="IELTS Academic-style practice with review gates."
        description="A serious IELTS preparation workspace for Reading, Listening, Writing, and Speaking practice. Learner pages show only practice-safe content; answer keys, transcripts, model answers, and verification evidence stay locked until submission or teacher/admin review."
        aside={
          <div>
            <h2>Integrity rules</h2>
            <p>{stats.disclaimer}</p>
            <p>No official IELTS score claims. No fake public totals. No answer keys before submission.</p>
          </div>
        }
      >
        <div className="btn-row">
          <Link className="button" href="/dashboard">Open dashboard</Link>
          <Link className="button secondary" href="/question-bank">Start practice</Link>
        </div>
      </PageHero>

      <section className="grid grid-4" aria-label="Truthful platform readiness counts">
        <MetricCard label="Validated imports" value={stats.validatedImportTotal.toLocaleString()} detail={stats.countLabel} />
        <MetricCard label="Reading" value={stats.readingQuestions.toLocaleString()} detail="Imported Academic Reading questions under strict learner gates." />
        <MetricCard label="Writing / Speaking" value={(stats.writingTasks + stats.speakingQuestions).toLocaleString()} detail="Writing tasks and Speaking questions with practice feedback flows." />
        <MetricCard label="Listening review" value={stats.listeningQuestions.toLocaleString()} detail="Listening content exists; audio quality remains marked for review/re-render." />
      </section>

      <section className="grid grid-2">
        <article className="panel">
          <h2>Student flow</h2>
          <p>Practice pages are designed around submit-first review: learners answer first, then see scoring, accepted answers, explanations, and transcript/model-answer material only where policy allows.</p>
          <div className="btn-row">
            <Link className="button" href="/practice/reading">Reading</Link>
            <Link className="button secondary" href="/practice/listening">Listening</Link>
            <Link className="button secondary" href="/practice/writing">Writing</Link>
            <Link className="button secondary" href="/practice/speaking">Speaking</Link>
          </div>
        </article>
        <article className="panel">
          <h2>Production gaps still visible</h2>
          <p>Listening audio is intentionally labelled as needing review/re-render before it can be treated as final learner-ready audio. Mock tests remain blocked unless published test records pass composition checks.</p>
          <Link className="button secondary" href="/mock-test">Check mock test readiness</Link>
        </article>
      </section>
    </>
  );
}
