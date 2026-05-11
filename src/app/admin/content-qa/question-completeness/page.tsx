import { PageHero } from "@/components/PageHero";
import { readQuestionCompletenessQaReport } from "@/modules/question-bank/questionCompletenessQaSystem";

export const dynamic = "force-dynamic";

function statusTone(status: string) {
  if (status === "READY") return "passed";
  if (status === "NEEDS_REVIEW") return "partial";
  return "blocked";
}

export default function QuestionCompletenessPage() {
  const report = readQuestionCompletenessQaReport();
  const issueCounts = Object.entries(report?.issueCounts || {}).sort((a, b) => Number(b[1]) - Number(a[1]));
  const bySkill = Object.entries(report?.bySkill || {});
  const sampleIssues = report?.sampleIssues || [];

  return (
    <>
      <PageHero
        kicker="Question completeness QA"
        title="Production readiness for every concrete IELTS question."
        description="This gate checks whether each question has enough information for students to answer, enough evidence for scoring, and the required passage, audio, rubric, explanation, and answer-key support."
        aside={<p>Questions with missing evidence stay blocked from production.</p>}
      />

      <section className="grid grid-4">
        <article className="metric-card">
          <span>Audited</span>
          <strong>{(report?.auditedConcreteQuestions || 0).toLocaleString()}</strong>
          <p>Concrete questions checked by the local QA gate.</p>
        </article>
        <article className="metric-card">
          <span>Ready</span>
          <strong>{(report?.readyConcreteQuestions || 0).toLocaleString()}</strong>
          <p>Questions with prompt, key, explanation, and required evidence.</p>
        </article>
        <article className="metric-card">
          <span>Needs Review</span>
          <strong>{(report?.needsReviewConcreteQuestions || 0).toLocaleString()}</strong>
          <p>Questions with warnings that should be improved before live use.</p>
        </article>
        <article className="metric-card">
          <span>Blocked</span>
          <strong>{(report?.blockedConcreteQuestions || 0).toLocaleString()}</strong>
          <p>Questions missing required IELTS evidence or production assets.</p>
        </article>
      </section>

      <section className="grid grid-2">
        <article className="panel">
          <h2>Skill Breakdown</h2>
          {bySkill.length ? (
            <div className="responsive-table">
              <table>
                <thead>
                  <tr>
                    <th>Skill</th>
                    <th>Audited</th>
                    <th>Ready</th>
                    <th>Review</th>
                    <th>Blocked</th>
                  </tr>
                </thead>
                <tbody>
                  {bySkill.map(([skill, stats]) => (
                    <tr key={skill}>
                      <td>{skill}</td>
                      <td>{stats.audited.toLocaleString()}</td>
                      <td>{stats.ready.toLocaleString()}</td>
                      <td>{stats.needsReview.toLocaleString()}</td>
                      <td>{stats.blocked.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>Run <code>npm.cmd run questions:verify-completeness</code> to generate this report.</p>
          )}
        </article>

        <article className="panel">
          <h2>Top Issue Types</h2>
          {issueCounts.length ? (
            <div className="responsive-table">
              <table>
                <thead>
                  <tr>
                    <th>Issue</th>
                    <th>Count</th>
                  </tr>
                </thead>
                <tbody>
                  {issueCounts.slice(0, 12).map(([issue, count]) => (
                    <tr key={issue}>
                      <td>{issue.replace(/_/g, " ")}</td>
                      <td>{Number(count).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>No issue summary has been generated yet.</p>
          )}
        </article>
      </section>

      <section className="panel">
        <h2>Sample Blocked or Review Items</h2>
        {sampleIssues.length ? (
          <div className="responsive-table">
            <table>
              <thead>
                <tr>
                  <th>Question</th>
                  <th>Skill</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Issues</th>
                </tr>
              </thead>
              <tbody>
                {sampleIssues.slice(0, 60).map((item) => (
                  <tr key={item.questionId}>
                    <td>{item.questionId}</td>
                    <td>{item.skill}</td>
                    <td>{item.type}</td>
                    <td>
                      <span className={`status-pill ${statusTone(item.status)}`}>{item.status.replace(/_/g, " ")}</span>
                    </td>
                    <td>{item.issues.map((qaIssue) => qaIssue.code.replace(/_/g, " ")).join(", ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>No sample issues were reported.</p>
        )}
        <p>{report?.policy || "Completeness QA blocks production use when required evidence is missing."}</p>
        <p className="small-text">Last checked: {report?.generatedAt || "Not yet run"}</p>
      </section>
    </>
  );
}
