import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import { getReadingPassageAdminSummary } from "@/modules/reading/passageDb";

export default async function ReadingLabPage() {
  const { passages, report } = await getReadingPassageAdminSummary();
  const qualityChecks = [
    { label: "Passages without questions", value: report.passages_without_questions },
    { label: "Questions without passages", value: report.questions_without_passages },
    { label: "Missing explanations", value: report.missing_explanations },
    { label: "Unreviewed passages", value: report.unreviewed_passages },
  ];

  return (
    <>
      <PageHero
        kicker="Reading Lab"
        title="Reading Strategy and Passage QA Lab."
        description="Use reviewed Reading passages, evidence maps, explanations, and timed practice only when the content is safe for students."
        aside={
          <div className="badge-list">
            <span className="badge green">Original passages only</span>
            <span className="badge amber">Evidence required</span>
            <span className="badge blue">IELTS-style practice</span>
          </div>
        }
      />

      <section className="grid grid-4">
        <article className="metric-card">
          <span>Total Passages</span>
          <strong>{report.total_passages.toLocaleString()}</strong>
          <p>Persisted Reading passages available for review.</p>
        </article>
        <article className="metric-card">
          <span>Unreviewed</span>
          <strong>{report.unreviewed_passages.toLocaleString()}</strong>
          <p>Must be reviewed before student use.</p>
        </article>
        <article className="metric-card">
          <span>Missing Evidence</span>
          <strong>{report.missing_explanations.toLocaleString()}</strong>
          <p>Questions need explanations or evidence mapping.</p>
        </article>
        <article className="metric-card">
          <span>Source</span>
          <strong>DB</strong>
          <p>{report.source}</p>
        </article>
      </section>

      <section className="grid grid-2">
        <article className="panel">
          <h2>Student Reading Flow</h2>
          <p>
            Published Reading practice should show the passage and questions side by side on desktop,
            switchable on mobile, and always include evidence-backed explanations after submission.
          </p>
          <div className="button-row">
            <Link className="button" href="/practice/reading">Start Reading Practice</Link>
            <Link className="button secondary" href="/question-bank?skill=reading">Open Question Bank</Link>
          </div>
        </article>
        <article className="panel">
          <h2>Quality Gate</h2>
          <div className="grid grid-2">
            {qualityChecks.map((check) => (
              <div className="soft-card" key={check.label}>
                <p className="kicker">{check.label}</p>
                <strong>{check.value.toLocaleString()}</strong>
              </div>
            ))}
          </div>
        </article>
      </section>

      <section className="panel">
        <div className="section-heading">
          <div>
            <p className="kicker">Passage review queue</p>
            <h2>Latest persisted Reading passages</h2>
          </div>
          <Link className="button secondary" href="/admin/reading-passages">Review passages</Link>
        </div>
        {passages.length === 0 ? (
          <p>No persisted Reading passages are available yet. Import or create original IELTS-style passages before opening student practice.</p>
        ) : (
          <div className="responsive-table">
            <table>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Module</th>
                  <th>Words</th>
                  <th>Readability</th>
                  <th>Questions</th>
                  <th>Evidence</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {passages.map((passage) => (
                  <tr key={passage.id}>
                    <td>
                      <strong>{passage.title}</strong>
                      <p>{passage.topic ?? "Topic pending"}</p>
                    </td>
                    <td>{passage.module} {passage.section}</td>
                    <td>{passage.wordCount.toLocaleString()}</td>
                    <td>{passage.readabilityScore}</td>
                    <td>{passage.linkedQuestionCount}</td>
                    <td>{passage.evidenceCount}</td>
                    <td><span className={passage.reviewStatus === "published" || passage.reviewStatus === "approved" ? "badge green" : "badge amber"}>{passage.reviewStatus}</span></td>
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
