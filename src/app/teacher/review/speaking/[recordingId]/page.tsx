import { redirect } from "next/navigation";
import { PageHero } from "@/components/PageHero";
import { TeacherFeedbackForm } from "@/components/teacher/TeacherFeedbackForm";
import { getServerRole, getServerUserId } from "@/lib/auth/serverRole";
import { getSpeakingReviewDetail } from "@/modules/review/teacherReviewDb";
import { getSpeakingSignedPlaybackForSubmission } from "@/modules/speaking/speakingAudioAssets";

export default async function SpeakingTeacherReviewPage({ params }: { params: { recordingId: string } }) {
  const userId = getServerUserId();
  if (!userId) redirect("/login");
  const role = getServerRole();
  if (!["teacher", "admin", "super_admin"].includes(role)) {
    return (
      <PageHero
        kicker="Access blocked"
        title="Speaking review is restricted."
        description="Only teacher, admin, and super admin accounts can review private Speaking submissions."
      />
    );
  }

  const detail = await getSpeakingReviewDetail(params.recordingId);
  const review = detail.review;
  const submission = detail.submission;
  const question = detail.question;
  const audioPlayback = await getSpeakingSignedPlaybackForSubmission({
    submissionId: params.recordingId,
    viewerUserId: userId,
    viewerRole: role,
    allowLegacyUrl: true,
  });

  return (
    <>
      <PageHero
        kicker="Speaking teacher review"
        title={"Review " + params.recordingId}
        description="Teacher review connects the saved recording, transcript, AI estimate, rubric scores, and final student-safe feedback."
        aside={<p>{review ? `Teacher reviewed band: ${review.teacherOverallBand}.` : "No teacher review has been saved for this recording yet."}</p>}
      />
      <section className="grid grid-3">
        <article className="card">
          <h2>Audio and transcript</h2>
          <div className="callout">
            <strong>{question?.part ?? "Speaking part context unavailable"}</strong>
            <p>{question?.questionPrompt ?? "The speaking question/cue-card metadata is not available yet."}</p>
            <p>Preparation: {question?.preparationTime ?? 0}s · Speaking time: {question?.speakingTime ?? submission?.duration ?? 0}s</p>
          </div>
          {audioPlayback.ok ? (
            <audio controls src={audioPlayback.url} data-testid="teacher-speaking-audio-player" />
          ) : (
            <div className="callout">
              {audioPlayback.message || "No stored audio URL is available for this recording."}
            </div>
          )}
          <p>{submission?.transcript ?? "Transcript is not available yet."}</p>
          <p>Duration: {submission?.duration ?? 0}s</p>
        </article>
        <article className="card">
          <h2>AI estimate</h2>
          <p>Estimated band: {submission?.estimatedBand ?? "Not scored"}</p>
          <p>{submission?.feedbackSummary ?? "No AI feedback summary is stored yet."}</p>
          <div className="badge-list">
            {detail.strengths.map((item) => <span className="badge green" key={item}>{item}</span>)}
            {detail.weaknesses.map((item) => <span className="badge amber" key={item}>{item}</span>)}
          </div>
        </article>
        <article className="card">
          <h2>Teacher scoring panel</h2>
          {review ? (
            <>
              <p>Status: {review.reviewStatus}</p>
              <pre>{JSON.stringify({
                fluencyCoherence: review.fluencyCoherenceScore,
                lexicalResource: review.lexicalResourceScore,
                grammar: review.grammarScore,
                pronunciation: review.pronunciationScore,
              }, null, 2)}</pre>
              <p>{review.overallComment ?? "No final teacher comment yet."}</p>
            </>
          ) : (
            <p>Create a teacher review record to save rubric scores and release feedback.</p>
          )}
          <p className="muted">If audio/transcript is unavailable, review can still release text-based teacher guidance without inventing a transcript.</p>
          <TeacherFeedbackForm submissionId={params.recordingId} submissionType="speaking" />
        </article>
      </section>
    </>
  );
}
