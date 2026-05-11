import { notFound, redirect } from "next/navigation";
import { getServerUserId } from "@/lib/auth/serverRole";
import { getMockTestSessionDetail } from "@/modules/mock-test/mockTestSessionDb";

export const dynamic = "force-dynamic";

function display(value: unknown) {
  if (value === null || value === undefined) return "Pending";
  if (typeof value === "number") return String(value);
  if (typeof value === "string") return value;
  return JSON.stringify(value);
}

function scoreSummary(skill: string, rawScores: Record<string, unknown>) {
  const value = rawScores[skill];
  if (!value || typeof value !== "object") return "Feedback pending";
  const score = value as { raw?: unknown; max?: unknown; status?: unknown };
  if (typeof score.raw === "number" && typeof score.max === "number") return `${score.raw}/${score.max}`;
  return typeof score.status === "string" ? score.status : "Feedback pending";
}

export default async function MockTestReportPage({ params }: { params: { sessionId: string } }) {
  const userId = getServerUserId();
  if (!userId) redirect("/login");

  const detail = await getMockTestSessionDetail({ studentId: userId, sessionId: params.sessionId });
  if (!detail) notFound();

  const report = (detail.report || {}) as Record<string, unknown>;
  const rawScores = (detail.rawScores || {}) as Record<string, unknown>;
  if (!detail.session.submitted) {
    return (
      <>
        <section className="page-hero">
          <p className="kicker">Mock review locked</p>
          <h1>{detail.mockTest.title}</h1>
          <p>
            Final review is locked until Listening, Reading, Writing, and Speaking have all been submitted.
            This protects answer keys, transcripts, and scoring feedback during test mode.
          </p>
          <div className="btn-row">
            <a className="button" href={`/mock-test/session/${detail.session.id}`}>Return to mock test</a>
            <a className="button secondary" href="/mock-test">Back to mock tests</a>
          </div>
        </section>
        <section className="panel">
          <h2>Module status</h2>
          <div className="grid grid-4">
            {Object.entries(detail.session.modules).map(([skill, module]) => (
              <article className="metric-card compact" key={skill}>
                <span>{skill}</span>
                <strong>{module.status}</strong>
                <p>{module.submittedAt ? `Submitted ${module.submittedAt}` : "Not submitted yet"}</p>
              </article>
            ))}
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <section className="page-hero">
        <p className="kicker">IELTS-style practice score report</p>
        <h1>{detail.mockTest.title}</h1>
        <p>
          This report is generated from saved answers. Reading and Listening use deterministic answer-key scoring.
          Writing and Speaking remain pending teacher or AI scoring where configured.
        </p>
        <p className="muted">IELTS-style academic practice material. Not an official IELTS test. Writing and Speaking scores are never fabricated.</p>
        <div className="btn-row">
          <a className="button secondary" href={`/mock-test/session/${detail.session.id}`}>Review Answers</a>
          <a className="button secondary" href="/mock-test">Back to Mock Tests</a>
        </div>
      </section>

      <section className="grid grid-4">
        <article className="metric-card">
          <span className="kicker">Overall estimated band</span>
          <strong>{display(report.overall_estimated_band)}</strong>
        </article>
        <article className="metric-card">
          <span className="kicker">Listening</span>
          <strong>{display(report.listening_band)}</strong>
        </article>
        <article className="metric-card">
          <span className="kicker">Reading</span>
          <strong>{display(report.reading_band)}</strong>
        </article>
        <article className="metric-card">
          <span className="kicker">Status</span>
          <strong>{detail.session.status}</strong>
        </article>
      </section>

      <section className="panel">
        <h2>Module lifecycle and scoring</h2>
        <div className="grid grid-4">
          {Object.entries(detail.session.modules).map(([skill, module]) => (
            <article className="metric-card compact" key={skill}>
              <span className="kicker">{skill}</span>
              <strong>{scoreSummary(skill, rawScores)}</strong>
              <p>Status: {module.status}</p>
              <p>{module.submittedAt ? `Submitted ${module.submittedAt}` : "Submission timestamp pending"}</p>
              {typeof module.timeSpentSeconds === "number" ? <p>{Math.round(module.timeSpentSeconds / 60)} minutes spent</p> : null}
              {module.feedbackStatus ? <p>Feedback: {module.feedbackStatus}</p> : null}
            </article>
          ))}
        </div>
        <details>
          <summary>Raw score JSON</summary>
          <pre>{JSON.stringify(rawScores, null, 2)}</pre>
        </details>
      </section>

      <section className="panel">
        <h2>Unanswered questions</h2>
        {detail.unansweredQuestionIds.length ? (
          <p>{detail.unansweredQuestionIds.join(", ")}</p>
        ) : (
          <p>No unanswered questions were detected at submission.</p>
        )}
      </section>

      <section className="panel">
        <h2>Study plan</h2>
        {Array.isArray(report.recommended_study_plan) ? (
          <ul>
            {report.recommended_study_plan.map((item, index) => <li key={`${item}-${index}`}>{String(item)}</li>)}
          </ul>
        ) : (
          <p>Teacher or AI study plan is pending.</p>
        )}
      </section>
    </>
  );
}
