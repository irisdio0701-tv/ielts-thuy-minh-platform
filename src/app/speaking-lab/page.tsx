import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import { getSpeakingLabData } from "@/modules/speaking/speakingDb";

export default async function SpeakingLabPage() {
  const data = await getSpeakingLabData();
  const { metrics } = data;

  return (
    <>
      <PageHero
        kicker="Speaking Lab"
        title="Speaking Practice and Review Readiness."
        description="Practice IELTS Parts 1, 2, and 3 with browser recording, honest scoring status, teacher review, and transcript-based feedback."
        aside={
          <div className="badge-list">
            <span className="badge green">Recorder UI ready</span>
            <span className="badge amber">Teacher review required</span>
            <span className="badge blue">Estimated feedback only</span>
          </div>
        }
      />

      <section className="grid grid-4">
        <article className="metric-card">
          <span>Speaking Prompts</span>
          <strong>{metrics.questionTotal.toLocaleString()}</strong>
          <p>{metrics.questionPublished.toLocaleString()} approved or published.</p>
        </article>
        <article className="metric-card">
          <span>Submissions</span>
          <strong>{metrics.submissionsTotal.toLocaleString()}</strong>
          <p>{metrics.submissionsPending.toLocaleString()} awaiting scoring or review.</p>
        </article>
        <article className="metric-card">
          <span>Recordings</span>
          <strong>{metrics.browserRecordings.toLocaleString()}</strong>
          <p>{metrics.missingRecordingUploads.toLocaleString()} missing saved audio paths.</p>
        </article>
        <article className="metric-card">
          <span>Teacher Queue</span>
          <strong>{metrics.teacherReviewsPending.toLocaleString()}</strong>
          <p>Pending Speaking review records.</p>
        </article>
      </section>

      <section className="grid grid-2">
        <article className="panel">
          <h2>IELTS Speaking Timing</h2>
          <div className="grid grid-3">
            {data.timings.map((timing) => (
              <div className="soft-card" key={timing.part}>
                <p className="kicker">{timing.part.toUpperCase()}</p>
                <h3>{timing.label}</h3>
                <p>Preparation: {timing.preparation_seconds}s</p>
                <p>Speaking: {timing.speaking_seconds}s</p>
              </div>
            ))}
          </div>
          <div className="button-row">
            <Link className="button" href="/speaking-examiner">Open Recorder</Link>
            <Link className="button secondary" href="/practice/speaking">Start Speaking Practice</Link>
          </div>
        </article>
        <article className="panel">
          <h2>Readiness Checks</h2>
          <div className="stack-list">
            {data.readiness.map((item) => (
              <div className="soft-card" key={item.label}>
                <p className="kicker">{item.label}</p>
                <h3>{item.status}</h3>
                <p>{item.detail}</p>
              </div>
            ))}
          </div>
        </article>
      </section>

      <section className="panel">
        <div className="section-heading">
          <div>
            <p className="kicker">Recent Speaking submissions</p>
            <h2>Stored Speaking assessment records</h2>
          </div>
          <Link className="button secondary" href="/teacher/review-queue">Teacher review queue</Link>
        </div>
        {data.recentSubmissions.length === 0 ? (
          <p>No persisted Speaking submissions are available yet. Record an answer and submit it for review to populate this table.</p>
        ) : (
          <div className="responsive-table">
            <table>
              <thead>
                <tr>
                  <th>Question</th>
                  <th>Band</th>
                  <th>Transcript</th>
                  <th>Duration</th>
                  <th>Scored By</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.recentSubmissions.map((submission) => (
                  <tr key={submission.id}>
                    <td>{submission.questionId}</td>
                    <td>{submission.estimatedBand ?? "Pending"}</td>
                    <td>{submission.transcriptStatus}</td>
                    <td>{submission.duration}s</td>
                    <td>{submission.scoredBy}</td>
                    <td><span className={submission.reviewStatus === "teacher_reviewed" ? "badge green" : "badge amber"}>{submission.reviewStatus}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel">
        <h2>Pronunciation Scoring Status</h2>
        <p><strong>{data.pronunciation.label}</strong></p>
        <p>{data.pronunciation.feedback_mode}</p>
        <p>{data.pronunciation.note}</p>
      </section>
    </>
  );
}
