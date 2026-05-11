import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import { getWritingStudioData } from "@/modules/writing/writingDb";

export default async function WritingStudioPage() {
  const data = await getWritingStudioData();
  const { metrics } = data;

  return (
    <>
      <PageHero
        kicker="Writing Studio"
        title="Writing Task Bank, Submission, and Review Studio."
        description="Plan, submit, score, and review IELTS Writing tasks while keeping AI estimates separate from teacher-confirmed feedback."
        aside={
          <div className="badge-list">
            <span className="badge green">Four criteria</span>
            <span className="badge amber">Teacher override</span>
            <span className="badge blue">Estimated band only</span>
          </div>
        }
      />

      <section className="grid grid-4">
        <article className="metric-card"><span>Writing Tasks</span><strong>{metrics.taskTotal.toLocaleString()}</strong><p>{metrics.taskPublished.toLocaleString()} approved or published.</p></article>
        <article className="metric-card"><span>Submissions</span><strong>{metrics.submissionTotal.toLocaleString()}</strong><p>Persisted Writing responses.</p></article>
        <article className="metric-card"><span>Review Queue</span><strong>{metrics.teacherReviewPending.toLocaleString()}</strong><p>Teacher review records pending.</p></article>
        <article className="metric-card"><span>Average Band</span><strong>{metrics.averageBand ?? "Pending"}</strong><p>Based on recent persisted submissions.</p></article>
      </section>

      <section className="grid grid-2">
        <article className="panel">
          <h2>Assessment Workflow</h2>
          <p>
            Writing submissions are stored with word count, criterion scores, estimated band, teacher review status, and detailed feedback payloads.
          </p>
          <div className="button-row">
            <Link className="button" href="/writing-correction">Submit Writing</Link>
            <Link className="button secondary" href="/teacher/review-queue">Teacher Review Queue</Link>
          </div>
        </article>
        <article className="panel">
          <h2>Readiness Checks</h2>
          <div className="stack-list">
            {data.readiness.map((item) => (
              <div className="soft-card" key={item.label}>
                <p className="kicker">{item.label}</p>
                <h3>{item.passed ? "Evidence available" : "Needs work"}</h3>
                <p>{item.detail}</p>
              </div>
            ))}
          </div>
        </article>
      </section>

      <section className="panel">
        <div className="section-heading">
          <div>
            <p className="kicker">Recent Writing submissions</p>
            <h2>Criterion score records</h2>
          </div>
          <Link className="button secondary" href="/analytics/writing">Writing analytics</Link>
        </div>
        {data.recentSubmissions.length === 0 ? (
          <p>No Writing submissions are available yet. Submit a practice response to populate criterion records.</p>
        ) : (
          <div className="responsive-table">
            <table>
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Words</th>
                  <th>Task</th>
                  <th>Coherence</th>
                  <th>Lexical</th>
                  <th>Grammar</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.recentSubmissions.map((submission) => (
                  <tr key={submission.id}>
                    <td>{submission.taskId}</td>
                    <td>{submission.wordCount}</td>
                    <td>{submission.taskScore ?? "Pending"}</td>
                    <td>{submission.coherenceCohesionScore ?? "Pending"}</td>
                    <td>{submission.lexicalResourceScore ?? "Pending"}</td>
                    <td>{submission.grammarScore ?? "Pending"}</td>
                    <td><span className={submission.teacherReviewStatus === "reviewed" ? "badge green" : "badge amber"}>{submission.teacherReviewStatus}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
