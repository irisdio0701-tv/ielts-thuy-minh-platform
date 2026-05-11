import { PageHero } from "@/components/PageHero";
import { readIeltsSuitabilityReport } from "@/modules/question-bank/ieltsSuitabilitySystem";

export default function IeltsSuitabilityAuditPage() {
  const report = readIeltsSuitabilityReport();
  const sampleIssues = report?.sampleIssues.slice(0, 12) || [];
  const aiResults = report?.aiSampleReview?.results.slice(0, 12) || [];

  return (
    <>
      <PageHero
        kicker="IELTS suitability audit"
        title="Question bank IELTS checklist and quarantine gate."
        description="This page separates IELTS-suitable practice from non-IELTS or unsafe content. It does not delete audio files."
        aside={<p>Run npm.cmd run audit:ielts-suitability -- --ai-sample=8 for a rule audit plus optional GPT sample review.</p>}
      />

      <section className="grid grid-4">
        <article className="metric-card"><p className="kicker">Concrete audited</p><span className="metric-value">{(report?.auditedConcreteQuestions || 0).toLocaleString()}</span></article>
        <article className="metric-card"><p className="kicker">Virtual universe</p><span className="metric-value">{(report?.virtualUniverseQuestions || 3600000).toLocaleString()}</span></article>
        <article className="metric-card"><p className="kicker">Kept for IELTS review</p><span className="metric-value">{(report?.keptForIeltsReview || 0).toLocaleString()}</span></article>
        <article className="metric-card"><p className="kicker">Quarantined</p><span className="metric-value">{(report?.quarantinedNonIelts || 0).toLocaleString()}</span></article>
      </section>

      <section className="panel">
        <h2>Safety policy</h2>
        <p>{report?.policy || "Suitability audit has not been run yet."}</p>
        <p className="small-text">Audio deleted by this audit: {report?.audioDeleted ?? 0}. Teacher/admin approval is still required before production publishing.</p>
      </section>

      <section className="panel">
        <h2>Skill summary</h2>
        <div className="responsive-table">
          <table>
            <thead><tr><th>Skill</th><th>Audited</th><th>Keep</th><th>Needs review</th><th>Quarantine</th></tr></thead>
            <tbody>
              {Object.entries(report?.bySkill || {}).map(([skill, row]) => (
                <tr key={skill}>
                  <td>{skill}</td>
                  <td>{row.audited.toLocaleString()}</td>
                  <td>{row.keep.toLocaleString()}</td>
                  <td>{row.needsReview.toLocaleString()}</td>
                  <td>{row.quarantine.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <h2>Sample rule issues</h2>
        {sampleIssues.length ? (
          <div className="stack">
            {sampleIssues.map((item) => (
              <article className="soft-card" key={item.questionId}>
                <h3>{item.questionId}</h3>
                <p>{item.skill} | {item.type} | {item.decision} | score {item.score}</p>
                <p>{item.issues.map((issue) => `${issue.code}: ${issue.message}`).join(" ")}</p>
              </article>
            ))}
          </div>
        ) : (
          <p>No sample issues were recorded.</p>
        )}
      </section>

      <section className="panel">
        <h2>GPT sample review</h2>
        <p className="small-text">GPT is used only as a sampled reviewer for fast QA. It is not used to approve all 3.6M questions one by one.</p>
        {aiResults.length ? (
          <div className="stack">
            {aiResults.map((item) => (
              <article className="soft-card" key={item.questionId}>
                <h3>{item.questionId}</h3>
                <p>{item.verdict} {typeof item.confidence === "number" ? `| confidence ${item.confidence}` : ""}</p>
                <p>{item.note || item.issues?.join(" ")}</p>
              </article>
            ))}
          </div>
        ) : (
          <p>{report?.aiSampleReview?.skippedReason || "No GPT sample review was requested in the latest audit."}</p>
        )}
      </section>
    </>
  );
}
