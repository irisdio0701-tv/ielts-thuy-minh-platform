import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import { MockTestComposerActions } from "@/components/mock-test/MockTestComposerActions";
import { buildMockTestComposerPlan } from "@/modules/mock-test/mockTestComposer";
import { getRecentMockTestsForAdmin } from "@/modules/mock-test/mockTestComposerDb";

export const dynamic = "force-dynamic";

function format(value: number) {
  return value.toLocaleString();
}

export default async function MockTestComposerPage() {
  const plan = buildMockTestComposerPlan();
  const recentTests = await getRecentMockTestsForAdmin();
  return (
    <>
      <PageHero
        kicker="Mock Test Composer"
        title="Build full IELTS tests from verified content only."
        description="This composer is intentionally strict. It selects only student-ready or verified content and blocks publishing until every IELTS section has enough validated questions."
        aside={<Link className="button secondary" href="/admin/content-qa/verification-workflow">Open Verification Queue</Link>}
      />

      <section className="grid grid-4">
        <article className="metric-card">
          <p className="kicker">Imported content</p>
          <span className="metric-value">{format(plan.totalImported)}</span>
        </article>
        <article className="metric-card">
          <p className="kicker">Mock-test usable</p>
          <span className="metric-value">{format(plan.totalUsable)}</span>
        </article>
        <article className="metric-card">
          <p className="kicker">Publish gate</p>
          <span className="metric-value">{plan.publishable ? "PASS" : "BLOCKED"}</span>
        </article>
        <article className="metric-card">
          <p className="kicker">Test type</p>
          <h3>{plan.testType}</h3>
        </article>
      </section>

      <section className="panel">
        <h2>Composer policy</h2>
        <p>{plan.policy}</p>
        {plan.blockers.length ? (
          <ul>
            {plan.blockers.map((blocker) => <li key={blocker}>{blocker}</li>)}
          </ul>
        ) : (
          <p>All section requirements are satisfied. Admin can proceed to persisted draft creation in the next workflow step.</p>
        )}
      </section>

      <MockTestComposerActions publishable={plan.publishable} recentTests={recentTests} />

      <section className="grid grid-2">
        {plan.sections.map((section) => (
          <article className="panel" key={section.skill}>
            <div className="badge-list">
              <span className="badge sapphire">{section.skill}</span>
              <span className={section.publishable ? "badge green" : "badge amber"}>
                {section.publishable ? "Ready" : "Not enough verified content"}
              </span>
            </div>
            <h2>{section.title}</h2>
            <p>{section.notes}</p>
            <p><strong>Required:</strong> {section.requiredQuestions} questions</p>
            <p><strong>Usable candidates:</strong> {format(section.candidateCount)}</p>
            <p><strong>Missing:</strong> {format(section.missing)}</p>
            <p><strong>Time limit:</strong> {section.timeLimitMinutes} minutes</p>
            {section.selectedQuestionIds.length ? (
              <details>
                <summary>Selected candidate IDs</summary>
                <ol>
                  {section.selectedQuestionIds.slice(0, 40).map((id) => (
                    <li key={id}>
                      <Link href={`/question-bank/practice/${encodeURIComponent(id)}`}>{id}</Link>
                    </li>
                  ))}
                </ol>
              </details>
            ) : (
              <p>No usable candidates yet.</p>
            )}
          </article>
        ))}
      </section>
    </>
  );
}
