import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import { getPublishedMockTestHub } from "@/modules/mock-test/mockTestDb";
import { getDefaultMockSections } from "@/modules/mock-test/mockTestEngine";

function badge(status: string) {
  const cls = status.includes("published") || status.includes("scored") || status.includes("reviewed")
    ? "green"
    : status.includes("progress") || status.includes("draft")
      ? "amber"
      : "";
  return <span className={"badge " + cls}>{status}</span>;
}

export default async function AdvancedMockPage() {
  const hub = await getPublishedMockTestHub();
  const academicSections = getDefaultMockSections("academic_full");
  const generalSections = getDefaultMockSections("general_full");
  const publishedSections = hub.tests.flatMap((test) => test.sections);
  const linkedQuestionTotal = hub.tests.reduce((sum, test) => sum + test.totalQuestions, 0);

  return (
    <>
      <PageHero
        kicker="Mock Test Engine"
        title="Advanced Timed IELTS Mock Test Readiness."
        description="The advanced mock engine must use persisted mock tests, sections, linked questions, saved sessions, timers, submissions, and score reports."
        aside={
          <div className="badge-list">
            <span className="badge green">Timer flow</span>
            <span className="badge amber">Publish gate</span>
            <span className="badge blue">Score report</span>
          </div>
        }
      />

      <section className="grid grid-4">
        <article className="metric-card"><span>Published Tests</span><strong>{hub.tests.length.toLocaleString()}</strong><p>Loaded from the production mock-test store.</p></article>
        <article className="metric-card"><span>Sections</span><strong>{publishedSections.length.toLocaleString()}</strong><p>Persisted sections linked to published tests.</p></article>
        <article className="metric-card"><span>Linked Questions</span><strong>{linkedQuestionTotal.toLocaleString()}</strong><p>Questions attached through mock-test section records.</p></article>
        <article className="metric-card"><span>Saved Sessions</span><strong>{hub.sessions.length.toLocaleString()}</strong><p>Current user test sessions.</p></article>
      </section>

      {hub.empty_state ? (
        <section className="panel">
          <h2>No published mock tests yet</h2>
          <p>{hub.empty_state}</p>
          <p>Admins should create sections, link validated questions, preview timing, and publish only after answer keys and media pass the gate.</p>
        </section>
      ) : null}

      <section className="grid grid-2">
        <article className="panel">
          <h2>Full Academic IELTS Structure</h2>
          <div className="stack-list">
            {academicSections.map((section) => (
              <div className="soft-card" key={section.title}>
                <p className="kicker">{section.skill}</p>
                <h3>{section.title}</h3>
                <p>{section.time_limit_minutes} minutes</p>
              </div>
            ))}
          </div>
        </article>
        <article className="panel">
          <h2>Full General Training IELTS Structure</h2>
          <div className="stack-list">
            {generalSections.map((section) => (
              <div className="soft-card" key={section.title}>
                <p className="kicker">{section.skill}</p>
                <h3>{section.title}</h3>
                <p>{section.time_limit_minutes} minutes</p>
              </div>
            ))}
          </div>
        </article>
      </section>

      <section className="panel">
        <div className="section-heading">
          <div>
            <p className="kicker">Published mock tests</p>
            <h2>Persisted test configuration</h2>
          </div>
          <div className="button-row">
            <Link className="button" href="/mock-test">Student mock hub</Link>
            <Link className="button secondary" href="/admin/content">Review content</Link>
          </div>
        </div>
        {hub.tests.length === 0 ? (
          <p>No mock-test configuration is available yet.</p>
        ) : (
          <div className="responsive-table">
            <table>
              <thead>
                <tr>
                  <th>Test</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Sections</th>
                  <th>Questions</th>
                  <th>Published</th>
                </tr>
              </thead>
              <tbody>
                {hub.tests.map((test) => (
                  <tr key={test.id}>
                    <td><strong>{test.title}</strong></td>
                    <td>{test.testType}</td>
                    <td>{badge(test.status)}</td>
                    <td>{test.sections.length}</td>
                    <td>{test.totalQuestions}</td>
                    <td>{test.publishedAt ?? "Not recorded"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel">
        <h2>Publish Gate for Advanced Mock Tests</h2>
        <div className="grid grid-4">
          <div className="soft-card"><p className="kicker">Sections</p><h3>{publishedSections.length > 0 ? "Configured" : "Blocked"}</h3><p>Each test needs ordered sections.</p></div>
          <div className="soft-card"><p className="kicker">Questions</p><h3>{linkedQuestionTotal > 0 ? "Linked" : "Blocked"}</h3><p>Each section needs validated questions.</p></div>
          <div className="soft-card"><p className="kicker">Media</p><h3>Gate required</h3><p>Listening sections require verified audio and transcripts.</p></div>
          <div className="soft-card"><p className="kicker">Reports</p><h3>After submission</h3><p>Score reports are created from saved section answers.</p></div>
        </div>
      </section>
    </>
  );
}
