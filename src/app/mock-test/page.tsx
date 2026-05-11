import { getPublishedMockTestHub } from "@/modules/mock-test/mockTestDb";
import { MockTestStartButton } from "@/components/mock-test/MockTestStartButton";

function badge(status: string) {
  const cls = status.includes("submitted") || status.includes("scored") || status.includes("published")
    ? "green"
    : status.includes("progress") || status.includes("started")
      ? "amber"
      : "";
  return <span className={"badge " + cls}>{status}</span>;
}

function reviewReady(status: string) {
  return ["review_available", "completed", "reviewed"].includes(status);
}

export default async function MockTestPage() {
  const { tests, sessions, empty_state } = await getPublishedMockTestHub();
  return (
    <>
      <section className="page-hero">
        <p className="kicker">Mock Test Engine</p>
        <h1>Full IELTS Mock Test</h1>
        <p>
          Published mock tests are loaded from the production mock-test store. Timers, sections, questions, submissions,
          and reports must be created through the admin mock-test workflow with persisted records and review gates.
        </p>
        <p className="muted">IELTS-style academic practice material. Not an official IELTS test.</p>
        <div className="btn-row">
          <a className="button" href="/practice">Start Practice</a>
          <a className="button secondary" href="/review-center">Review Completed Work</a>
        </div>
      </section>

      {empty_state ? (
        <section className="panel">
          <h2>No published mock tests yet</h2>
          <p>{empty_state}</p>
          <p>Admin or teacher users should publish a validated mock test before this page offers a timed test launch.</p>
          <a className="button secondary" href="/admin/mock-test/composer">Open admin mock-test composer</a>
        </section>
      ) : (
        <section className="grid grid-3">
          {tests.map((test) => (
            <article className="metric-card" key={test.id}>
              <p className="kicker">{test.testType}</p>
              <h3>{test.title}</h3>
              {badge(test.status)}
              <p>{test.totalQuestions} linked questions</p>
              <p>{test.sections.length} timed modules: Listening, Reading, Writing, Speaking.</p>
              <p>Published: {test.publishedAt || "Not recorded"}</p>
              <MockTestStartButton mockTestId={test.id} />
            </article>
          ))}
        </section>
      )}

      {tests.map((test) => (
        <section className="panel" key={`${test.id}-sections`}>
          <h2>{test.title} Sections</h2>
          {test.sections.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Section</th><th>Skill</th><th>Time</th><th>Questions</th></tr>
                </thead>
                <tbody>
                  {test.sections.map((section) => (
                    <tr key={section.id}>
                      <td>{section.title}</td>
                      <td>{section.skill}</td>
                      <td>{section.timeLimitMinutes} minutes</td>
                      <td>{section.questionCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>No persisted sections are linked to this mock test yet.</p>
          )}
        </section>
      ))}

      <section className="panel">
        <h2>Your Recent Mock Test Sessions</h2>
        {sessions.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Session</th><th>Status</th><th>Current section</th><th>Time remaining</th><th>Updated</th><th>Action</th></tr>
              </thead>
              <tbody>
                {sessions.map((session) => (
                  <tr key={session.id}>
                    <td>{session.id}</td>
                    <td>{badge(session.status)}</td>
                    <td>{session.currentSection || "Not started"}</td>
                    <td>{session.timeRemaining ?? "Not recorded"}</td>
                    <td>{session.updatedAt}</td>
                    <td>
                      <div className="btn-row">
                        <a className="button secondary" href={`/mock-test/session/${session.id}`}>Continue</a>
                        {reviewReady(session.status) ? (
                          <a className="button secondary" href={`/mock-test/session/${session.id}/report`}>Report</a>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>No saved mock-test sessions are available for the current user.</p>
        )}
      </section>
    </>
  );
}
