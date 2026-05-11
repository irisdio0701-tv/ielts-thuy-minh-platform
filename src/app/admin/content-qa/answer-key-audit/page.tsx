import { ContentQaPanel } from "@/components/OpsCards";
import { PageHero } from "@/components/PageHero";
import { readAnswerKeyQaReport } from "@/modules/question-bank/answerKeyQaSystem";
import { getAnswerKeyCoverageReport, readAnswerKeyReviewStore } from "@/modules/question-bank/answerKeySystem";

export const dynamic = "force-dynamic";

export default function AnswerKeyAuditPage() {
  const coverage = getAnswerKeyCoverageReport();
  const store = readAnswerKeyReviewStore();
  const qaReport = readAnswerKeyQaReport();
  const sampleBlockedIds = qaReport?.failedQuestionIds.slice(0, 24) || [];
  const issueCounts = Object.entries(qaReport?.issueCounts || {});

  return (
    <>
      <PageHero
        kicker="Answer key audit"
        title="Evidence-backed answer keys for Reading and Listening."
        description="Audit acceptable answers, word limits, transcript support, evidence highlights, distractor explanations, and answer-key confidence."
        aside={<p>Broken keys stay out of published student practice.</p>}
      />

      <section className="grid grid-4">
        <article className="metric-card">
          <span>Coverage</span>
          <strong>{coverage.coverage_percentage}%</strong>
          <p>Every generated question has a structured generated key.</p>
        </article>
        <article className="metric-card">
          <span>Verified</span>
          <strong>{coverage.verified_answer_count.toLocaleString()}</strong>
          <p>Teacher/admin verified overlays saved locally.</p>
        </article>
        <article className="metric-card">
          <span>Blocked</span>
          <strong>{coverage.blocked_from_publishing.toLocaleString()}</strong>
          <p>Generated keys remain blocked until review.</p>
        </article>
        <article className="metric-card">
          <span>Review Logs</span>
          <strong>{store.logs.length.toLocaleString()}</strong>
          <p>Recent answer-key verification actions.</p>
        </article>
        <article className="metric-card">
          <span>Concrete QA Verified</span>
          <strong>{(qaReport?.automatedQaVerifiedConcrete || 0).toLocaleString()}</strong>
          <p>Concrete preview items that passed automated answer-key QA.</p>
        </article>
        <article className="metric-card">
          <span>Concrete QA Review</span>
          <strong>{(qaReport?.needsReviewConcrete || 0).toLocaleString()}</strong>
          <p>Concrete preview items blocked by the current QA gate.</p>
        </article>
        <article className="metric-card">
          <span>Virtual Published</span>
          <strong>{(qaReport?.automatedQaVerifiedVirtual || 0).toLocaleString()}</strong>
          <p>Virtual items visible after the AI/rule answer-key gate.</p>
        </article>
        <article className="metric-card">
          <span>Virtual Blocked</span>
          <strong>{(qaReport?.blockedVirtual || 0).toLocaleString()}</strong>
          <p>Virtual items hidden until missing production requirements are resolved.</p>
        </article>
      </section>

      <section className="grid grid-2">
        <article className="panel">
          <h2>Automated QA Issue Summary</h2>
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
                  {issueCounts.map(([issue, count]) => (
                    <tr key={issue}>
                      <td>{issue.replace(/_/g, " ")}</td>
                      <td>{Number(count).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>No automated QA issue report has been generated yet.</p>
          )}
          <p>{qaReport?.policy || "Run npm.cmd run answer-keys:verify to generate the QA report."}</p>
        </article>
        <article className="panel">
          <h2>Sample Blocked IDs</h2>
          {sampleBlockedIds.length ? (
            <div className="chip-list">
              {sampleBlockedIds.map((id) => (
                <span className="status-pill blocked" key={id}>
                  {id}
                </span>
              ))}
            </div>
          ) : (
            <p>No blocked answer-key samples were reported.</p>
          )}
          <p>These samples help reviewers quickly inspect why a batch is blocked.</p>
        </article>
      </section>

      <section className="panel">
        <h2>Teacher/Admin Review API</h2>
        <p>
          Use <code>GET /api/admin/answer-keys/review?question_id=...</code> to inspect a
          generated key and <code>POST /api/admin/answer-keys/review</code> to verify, reject,
          approve, or publish a corrected answer key.
        </p>
        <pre>{JSON.stringify(coverage, null, 2)}</pre>
      </section>

      <ContentQaPanel />
    </>
  );
}
