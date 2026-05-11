import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import { getGrammarAcademyData } from "@/modules/grammar/grammarDb";

export default async function GrammarAcademyPage() {
  const data = await getGrammarAcademyData();
  const { metrics } = data;

  return (
    <>
      <PageHero
        kicker="Grammar Academy"
        title="Grammar Repair Connected to Writing and Speaking Evidence."
        description="Grammar practice is driven by scored Writing and Speaking records, teacher review queues, and IELTS-style accuracy goals."
        aside={
          <div className="badge-list">
            <span className="badge green">Criterion aligned</span>
            <span className="badge amber">Evidence required</span>
            <span className="badge blue">Writing and Speaking</span>
          </div>
        }
      />

      <section className="grid grid-4">
        <article className="metric-card"><span>Writing Grammar Records</span><strong>{metrics.writingWithGrammar.toLocaleString()}</strong><p>Submissions with grammar criterion scores.</p></article>
        <article className="metric-card"><span>Speaking Grammar Records</span><strong>{metrics.speakingWithGrammar.toLocaleString()}</strong><p>Speaking submissions with grammar criterion scores.</p></article>
        <article className="metric-card"><span>Review Queue</span><strong>{(metrics.writingReviewPending + metrics.speakingReviewPending).toLocaleString()}</strong><p>Teacher records awaiting review.</p></article>
        <article className="metric-card"><span>Average Grammar</span><strong>{metrics.averageWritingGrammar ?? metrics.averageSpeakingGrammar ?? "Pending"}</strong><p>Based on recent persisted scoring records.</p></article>
      </section>

      <section className="grid grid-2">
        <article className="panel">
          <h2>Grammar Focus Areas</h2>
          <ul>
            {data.focusAreas.map((area) => <li key={area}>{area}</li>)}
          </ul>
          <div className="button-row">
            <Link className="button" href="/writing-correction">Repair Writing Grammar</Link>
            <Link className="button secondary" href="/speaking-examiner">Practise Speaking Grammar</Link>
          </div>
        </article>
        <article className="panel">
          <h2>Evidence Policy</h2>
          <p>
            Grammar recommendations should come from stored submissions, teacher comments, or validated practice items. If no scored evidence exists, the academy shows an honest empty state instead of invented weaknesses.
          </p>
          <p>Source: {data.source}</p>
        </article>
      </section>

      <section className="grid grid-2">
        <article className="panel">
          <h2>Recent Writing Grammar Signals</h2>
          {data.recentWriting.length === 0 ? <p>No Writing grammar records yet.</p> : (
            <div className="responsive-table">
              <table>
                <thead><tr><th>Task</th><th>Grammar</th><th>Words</th><th>Status</th></tr></thead>
                <tbody>{data.recentWriting.map((item) => <tr key={item.id}><td>{item.taskId}</td><td>{item.grammarScore ?? "Pending"}</td><td>{item.wordCount}</td><td>{item.teacherReviewStatus}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </article>
        <article className="panel">
          <h2>Recent Speaking Grammar Signals</h2>
          {data.recentSpeaking.length === 0 ? <p>No Speaking grammar records yet.</p> : (
            <div className="responsive-table">
              <table>
                <thead><tr><th>Question</th><th>Grammar</th><th>Duration</th><th>Status</th></tr></thead>
                <tbody>{data.recentSpeaking.map((item) => <tr key={item.id}><td>{item.questionId}</td><td>{item.grammarScore ?? "Pending"}</td><td>{item.duration}s</td><td>{item.reviewStatus}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </article>
      </section>
    </>
  );
}
