import { redirect } from "next/navigation";
import { PageHero } from "@/components/PageHero";
import { TeacherFeedbackForm } from "@/components/teacher/TeacherFeedbackForm";
import { getServerRole, getServerUserId } from "@/lib/auth/serverRole";
import { getWritingReviewDetail } from "@/modules/review/teacherReviewDb";

export default async function WritingTeacherReviewPage({ params }: { params: { submissionId: string } }) {
  const userId = getServerUserId();
  if (!userId) redirect("/login");
  const role = getServerRole();
  if (!["teacher", "admin", "super_admin"].includes(role)) {
    return (
      <PageHero
        kicker="Access blocked"
        title="Writing review is restricted."
        description="Only teacher, admin, and super admin accounts can review private Writing submissions."
      />
    );
  }

  const detail = await getWritingReviewDetail(params.submissionId);
  const review = detail.review;
  const submission = detail.submission;
  const task = detail.task;

  return (
    <>
      <PageHero
        kicker="Writing teacher review"
        title={"Review " + params.submissionId}
        description="Teacher review connects the prompt response, AI estimate, rubric criteria, corrections, and final student-safe feedback."
        aside={<p>{review ? `Teacher reviewed band: ${review.teacherOverallBand}.` : "No teacher review has been saved for this submission yet."}</p>}
      />
      <section className="grid grid-3">
        <article className="card">
          <h2>Prompt and submission</h2>
          <p>Task: {task?.taskType ?? submission?.taskId ?? "Unknown task"}</p>
          <p>Time limit: {task?.timeLimit ?? 60} minutes</p>
          <p>Minimum words: {task?.minimumWordCount ?? "Not recorded"}</p>
          <div className="callout">
            <strong>Prompt</strong>
            <p>{task?.prompt ?? "Prompt metadata is not available for this submission."}</p>
            {task?.visualUrl ? <p>Visual: {task.visualUrl}</p> : null}
          </div>
          <p>Word count: {submission?.wordCount ?? 0}</p>
          <p>Submitted: {submission?.submittedAt ? submission.submittedAt.toLocaleString() : "Unknown"}</p>
          <p>{submission?.responseText ?? "The writing response is not available yet."}</p>
        </article>
        <article className="card">
          <h2>AI feedback</h2>
          <p>Estimated band: {submission?.estimatedBand ?? "Not scored"}</p>
          <p>{submission?.feedbackSummary ?? "No AI feedback summary is stored yet."}</p>
          <ul>{detail.aiDetailedFeedback.map((item) => <li key={item}>{item}</li>)}</ul>
        </article>
        <article className="card">
          <h2>Teacher scoring panel</h2>
          {review ? (
            <>
              <p>Status: {review.reviewStatus}</p>
              <pre>{JSON.stringify({
                taskResponseOrAchievement: review.taskResponseOrAchievementScore,
                coherenceCohesion: review.coherenceCohesionScore,
                lexicalResource: review.lexicalResourceScore,
                grammar: review.grammarScore,
              }, null, 2)}</pre>
              <p>{review.overallComment ?? "No final teacher comment yet."}</p>
              <ul>{detail.corrections.map((item) => <li key={item}>{item}</li>)}</ul>
            </>
          ) : (
            <p>Create a teacher review record to save rubric scores and release feedback.</p>
          )}
          <p className="muted">Teacher feedback can be released to learners, but private admin metadata is not shown to students.</p>
          <TeacherFeedbackForm submissionId={params.submissionId} submissionType="writing" />
        </article>
      </section>
    </>
  );
}
