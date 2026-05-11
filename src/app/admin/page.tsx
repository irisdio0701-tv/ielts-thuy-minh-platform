import { getAdminDashboardData } from "@/modules/dashboard/managementData";

export default async function AdminDashboardPage() {
  const data = await getAdminDashboardData();
  const metrics = [
    ["Total students", data.total_students],
    ["Active students", data.active_students],
    ["Total teachers", data.total_teachers],
    ["Total questions", data.total_questions.toLocaleString()],
    ["Published questions", data.published_questions],
    ["Draft questions", data.draft_questions.toLocaleString()],
    ["Pending review questions", data.pending_review_questions.toLocaleString()],
    ["Missing audio", data.missing_audio.toLocaleString()],
  ];
  return (
    <>
      <section className="page-hero">
        <p className="kicker">Administration</p>
        <h1>Platform Management Dashboard</h1>
        <p>Manage users, courses, content, review workflows, reports, and production readiness from real platform state. Empty metrics are shown honestly until database records exist.</p>
      </section>
      <section className="grid grid-4">
        {metrics.map(([label, value]) => (
          <article className="metric-card" key={label}>
            <p className="kicker">{label}</p>
            <span className="metric-value">{value}</span>
          </article>
        ))}
      </section>
      <section className="panel">
        <h2>Management Actions</h2>
        <div className="btn-row">
          <a className="button" href="/admin/cms-import">Import Content</a>
          <a className="button secondary" href="/admin/content-review">Review Queue</a>
          <a className="button secondary" href="/admin/answer-keys">Answer Key Audit</a>
          <a className="button secondary" href="/admin/production-readiness">Production Readiness</a>
        </div>
      </section>
      <section className="panel">
        <h2>System Health Warnings</h2>
        <ul>{data.system_health_warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
      </section>
    </>
  );
}
