import { PageHero } from "@/components/PageHero";
import { readAcademicIeltsFilterReport } from "@/modules/question-bank/academicIeltsFilterSystem";

export default function AcademicIeltsFilterPage() {
  const report = readAcademicIeltsFilterReport();
  const sampleIssues = report?.sampleIssues.slice(0, 16) || [];

  return (
    <>
      <PageHero
        kicker="Academic IELTS-only filter"
        title="High-academic IELTS question bank screening."
        description="This filter keeps Academic IELTS-style questions and archives General Training-only or non-IELTS content from production visibility without deleting audio."
        aside={<p>Run npm.cmd run audit:academic-ielts after importing or generating new questions.</p>}
      />

      <section className="grid grid-4">
        <article className="metric-card"><p className="kicker">Concrete audited</p><span className="metric-value">{(report?.auditedConcreteQuestions || 0).toLocaleString()}</span></article>
        <article className="metric-card"><p className="kicker">Academic core</p><span className="metric-value">{(report?.virtualAcademicCore || 0).toLocaleString()}</span></article>
        <article className="metric-card"><p className="kicker">Archived non-academic</p><span className="metric-value">{(report?.virtualArchivedNotAcademic || 0).toLocaleString()}</span></article>
        <article className="metric-card"><p className="kicker">Audio deleted</p><span className="metric-value">{report?.audioDeleted ?? 0}</span></article>
      </section>

      <section className="panel">
        <h2>Academic policy</h2>
        <p>{report?.policy || "Academic IELTS filter has not been run yet."}</p>
      </section>

      <section className="panel">
        <h2>Skill summary</h2>
        <div className="responsive-table">
          <table>
            <thead><tr><th>Skill</th><th>Audited</th><th>Academic core</th><th>Review</th><th>Archived</th></tr></thead>
            <tbody>
              {Object.entries(report?.bySkill || {}).map(([skill, row]) => (
                <tr key={skill}>
                  <td>{skill}</td>
                  <td>{row.audited.toLocaleString()}</td>
                  <td>{row.academicCore.toLocaleString()}</td>
                  <td>{row.academicReview.toLocaleString()}</td>
                  <td>{row.archived.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <h2>Archived or review samples</h2>
        {sampleIssues.length ? (
          <div className="stack">
            {sampleIssues.map((item) => (
              <article className="soft-card" key={item.questionId}>
                <h3>{item.questionId}</h3>
                <p>{item.skill} | {item.level} | {item.type} | {item.decision} | score {item.score}</p>
                <p>{item.issues.map((issue) => `${issue.code}: ${issue.message}`).join(" ")}</p>
              </article>
            ))}
          </div>
        ) : (
          <p>No academic filter issues recorded.</p>
        )}
      </section>
    </>
  );
}
