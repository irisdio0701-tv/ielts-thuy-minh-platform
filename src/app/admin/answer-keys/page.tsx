import { getAnswerKeyCoverageReport } from "@/modules/question-bank/answerKeySystem";

export default function AnswerKeyAuditPage() {
  const report = getAnswerKeyCoverageReport();
  return (
    <>
      <section className="page-hero">
        <p className="kicker">Answer Key Management</p>
        <h1>Answer Key Audit and Verification</h1>
        <p>Generated keys are separated from teacher-verified keys. Objective questions cannot be production-published without a valid, reviewed answer key.</p>
      </section>
      <section className="grid grid-4">
        <article className="metric-card"><p className="kicker">Coverage</p><span className="metric-value">{report.coverage_percentage}%</span></article>
        <article className="metric-card"><p className="kicker">Teacher Verified</p><span className="metric-value">{report.teacher_verified_percentage}%</span></article>
        <article className="metric-card"><p className="kicker">AI/Rule Published</p><span className="metric-value">{report.ai_gate_published_percentage}%</span></article>
        <article className="metric-card"><p className="kicker">Blocked from Publishing</p><span className="metric-value">{report.blocked_from_publishing.toLocaleString()}</span></article>
      </section>
      <section className="grid grid-3">
        <article className="metric-card"><p className="kicker">Concrete QA Verified</p><span className="metric-value">{report.automated_qa_verified_concrete_answer_count.toLocaleString()}</span></article>
        <article className="metric-card"><p className="kicker">Concrete QA Review</p><span className="metric-value">{report.automated_qa_needs_review_concrete_answer_count.toLocaleString()}</span></article>
        <article className="metric-card"><p className="kicker">QA Last Checked</p><span className="metric-value small">{report.automated_qa_last_checked_at || "Not run"}</span></article>
      </section>
      <section className="panel">
        <h2>Teacher/Admin Audit Workflow</h2>
        <ol>
          <li>View the question, passage, audio transcript, or task prompt.</li>
          <li>Edit the generated answer key and accepted alternatives.</li>
          <li>Add explanation, reviewer note, and verification status.</li>
          <li>Mark as teacher verified, reject, or send back for correction.</li>
        </ol>
      </section>
    </>
  );
}
