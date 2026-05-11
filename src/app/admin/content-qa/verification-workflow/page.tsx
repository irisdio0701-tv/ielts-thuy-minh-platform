import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import { CONTENT_LIFECYCLE_STATUSES } from "@/modules/content/contentLifecycle";
import { getContentVerificationQueue } from "@/modules/content/contentVerificationQueue";

export const dynamic = "force-dynamic";

function format(value: number) {
  return value.toLocaleString();
}

export default function VerificationWorkflowPage({
  searchParams,
}: {
  searchParams?: { skill?: string; status?: string; issue?: string; q?: string };
}) {
  const skill = (searchParams?.skill || "all") as "all";
  const status = (searchParams?.status || "all") as "all";
  const queue = getContentVerificationQueue({
    skill: skill as never,
    status: status as never,
    issue: searchParams?.issue,
    query: searchParams?.q,
    limit: 160,
  });

  return (
    <>
      <PageHero
        kicker="Teacher/Admin Verification"
        title="Content lifecycle and blocked-question review."
        description="Review imported and generated IELTS items before they can become student-ready or appear in mock-test composition. This page is intentionally conservative: it shows why content is blocked instead of auto-publishing it."
        aside={<Link className="button secondary" href="/admin/content-qa">Back to Content QA</Link>}
      />

      <section className="grid grid-4">
        <article className="metric-card">
          <p className="kicker">Imported items</p>
          <span className="metric-value">{format(queue.total)}</span>
        </article>
        <article className="metric-card">
          <p className="kicker">Mock-test usable</p>
          <span className="metric-value">{format(queue.usableForMockTest)}</span>
        </article>
        <article className="metric-card">
          <p className="kicker">Blocked</p>
          <span className="metric-value">{format(queue.blocked)}</span>
        </article>
        <article className="metric-card">
          <p className="kicker">Filtered rows</p>
          <span className="metric-value">{format(queue.filteredCount)}</span>
        </article>
      </section>

      <section className="panel">
        <h2>Lifecycle policy</h2>
        <div className="badge-list">
          {CONTENT_LIFECYCLE_STATUSES.map((item) => (
            <span className="badge" key={item}>{item}</span>
          ))}
        </div>
        <p>
          Imported/generated content starts as draft or needs review. Blocked content cannot appear in student practice
          or mock-test composer. Only validated student-ready, teacher-verified, or published items can be selected for
          mock tests. Generated content is never auto-published.
        </p>
      </section>

      <section className="grid grid-4">
        {Object.entries(queue.bySkill).map(([skillName, summary]) => (
          <article className="metric-card" key={skillName}>
            <p className="kicker">{skillName}</p>
            <h3>{format(summary.usable)} usable</h3>
            <p>{format(summary.blocked)} blocked / {format(summary.total)} total</p>
            <Link className="button secondary" href={`/admin/content-qa/verification-workflow?skill=${skillName}`}>
              Review {skillName}
            </Link>
          </article>
        ))}
      </section>

      <section className="grid grid-2">
        <article className="panel">
          <h2>Status summary</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Status</th><th>Count</th></tr>
              </thead>
              <tbody>
                {Object.entries(queue.byStatus).map(([statusName, count]) => (
                  <tr key={statusName}><td>{statusName}</td><td>{format(count)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
        <article className="panel">
          <h2>Top blocking reasons</h2>
          {queue.topIssues.length ? (
            <ol>
              {queue.topIssues.map((issue) => (
                <li key={issue.reason}><strong>{format(issue.count)}</strong> - {issue.reason}</li>
              ))}
            </ol>
          ) : (
            <p>No blocking reasons found.</p>
          )}
        </article>
      </section>

      <section className="panel">
        <h2>Review queue</h2>
        <p className="small-text">
          Showing up to 160 rows. Use query params such as <code>?skill=reading</code>, <code>?status=blocked</code>,
          or <code>?issue=audio</code> for focused review.
        </p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Item</th>
                <th>Skill</th>
                <th>Type</th>
                <th>Status</th>
                <th>Quality</th>
                <th>Blocking reasons</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {queue.rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.id}</strong>
                    <p className="small-text">{row.question}</p>
                  </td>
                  <td>{row.skillLabel}</td>
                  <td>{row.typeLabel || row.type}</td>
                  <td><span className="badge">{row.status}</span></td>
                  <td>{row.qualityScore}/100</td>
                  <td>
                    {row.blockingReasons.length ? (
                      <ul>
                        {row.blockingReasons.slice(0, 4).map((reason) => <li key={reason}>{reason}</li>)}
                      </ul>
                    ) : (
                      <span>Ready for mock-test selection after review.</span>
                    )}
                  </td>
                  <td>
                    <Link className="button secondary" href={`/question-bank/practice/${encodeURIComponent(row.id)}`}>
                      Preview layout
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
