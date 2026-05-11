import { PageHero } from "@/components/PageHero";
import { getVisibleTeacherFeedback } from "@/modules/review/teacherReviewDb";

export default async function TeacherFeedbackViewPage() {
  const feedback = await getVisibleTeacherFeedback();

  return (
    <>
      <PageHero
        kicker="Teacher feedback"
        title="Student-safe reviewed feedback."
        description="Students see teacher-reviewed scores, criterion feedback, top weaknesses, and next action, but never internal calibration labels."
        aside={<p>Internal mismatch and engine issue details are intentionally hidden.</p>}
      />
      <section className="grid grid-2">
        {feedback.length ? feedback.map((item) => (
          <article className="card" key={item.id}>
            <p className="kicker">{item.submissionType}</p>
            <h3>{item.submissionId ?? "Teacher feedback"}</h3>
            <p>{item.feedbackText}</p>
          </article>
        )) : (
          <article className="card">
            <p className="kicker">Awaiting reviewed feedback</p>
            <h3>No teacher feedback is visible yet</h3>
            <p>Feedback appears here only after a teacher marks it visible to the student.</p>
          </article>
        )}
      </section>
    </>
  );
}
