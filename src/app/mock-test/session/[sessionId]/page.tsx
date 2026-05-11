import { notFound, redirect } from "next/navigation";
import { getServerUserId } from "@/lib/auth/serverRole";
import { MockTestSessionRunner } from "@/components/mock-test/MockTestSessionRunner";
import { getMockTestSessionDetail } from "@/modules/mock-test/mockTestSessionDb";

export const dynamic = "force-dynamic";

function moduleTone(status: string) {
  if (status.includes("submitted") || status.includes("review")) return "green";
  if (status.includes("progress")) return "amber";
  return "";
}

export default async function MockTestSessionPage({ params }: { params: { sessionId: string } }) {
  const userId = getServerUserId();
  if (!userId) redirect("/login");

  const detail = await getMockTestSessionDetail({ studentId: userId, sessionId: params.sessionId });
  if (!detail) notFound();

  return (
    <>
      <section className="page-hero">
        <p className="kicker">IELTS exam runner</p>
        <h1>{detail.mockTest.title}</h1>
        <p>
          Work section by section. Answers are saved to the production mock-test session store. Transcripts, answer keys,
          and explanations stay hidden until submission.
        </p>
        <p className="muted">IELTS-style academic practice material. Not an official IELTS test.</p>
        <div className="btn-row">
          <a className="button secondary" href="/mock-test">Back to Mock Tests</a>
          {detail.session.submitted ? <a className="button" href={`/mock-test/session/${detail.session.id}/report`}>Open Report</a> : null}
        </div>
      </section>

      <section className="panel">
        <div className="split-header">
          <div>
            <p className="kicker">Exam-room module order</p>
            <h2>Listening → Reading → Writing → Speaking → Review</h2>
            <p className="muted">Future modules stay locked until the current module is submitted. Writing and Speaking feedback remains pending unless a real AI or teacher review exists.</p>
          </div>
          <div className="metric-card compact">
            <span className="kicker">Final review</span>
            <strong>{detail.session.submitted ? "Unlocked" : "Locked"}</strong>
          </div>
        </div>
        <div className="grid grid-4">
          {Object.entries(detail.session.modules).map(([skill, module]) => (
            <article className="metric-card compact" key={skill}>
              <span className="kicker">{skill}</span>
              <strong>{module.status}</strong>
              <span className={`badge ${moduleTone(module.status)}`}>{module.submittedAt ? "submitted" : module.startedAt ? "in progress" : "locked"}</span>
              <p>{module.submittedAt ? `Submitted ${module.submittedAt}` : module.startedAt ? `Started ${module.startedAt}` : "Waiting for earlier modules"}</p>
              {typeof module.timeSpentSeconds === "number" ? <p>{Math.round(module.timeSpentSeconds / 60)} minutes spent</p> : null}
            </article>
          ))}
        </div>
      </section>

      <MockTestSessionRunner
        sessionId={detail.session.id}
        submitted={detail.session.submitted}
        initialTimeRemaining={detail.session.timeRemaining}
        sections={detail.sections}
      />
    </>
  );
}
