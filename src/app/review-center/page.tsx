import { PageHero } from "@/components/PageHero";
import { getStudentDashboardData } from "@/modules/dashboard/managementData";

export default async function ReviewCenterPage() {
  const student = await getStudentDashboardData();
  const hasReviewData = student.completed_tasks + student.teacher_feedback + student.writing_submissions + student.speaking_submissions > 0;

  return (
    <>
      <PageHero
        kicker="Review center"
        title="Every mistake becomes a learning event."
        description="Review wrong Reading questions, wrong Listening questions, Writing/Speaking feedback history, vocabulary reviews, bookmarks, and teacher comments."
        aside={<p>Filters: skill, mistake type, question type, topic, date, difficulty, resolved/unresolved.</p>}
      />
      {hasReviewData ? (
        <section className="grid grid-2">
          <article className="card">
            <p className="kicker">Completed practice</p>
            <h3>{student.completed_tasks} saved attempt(s)</h3>
            <p>Review cards will be populated from scored answers, explanations, and teacher feedback.</p>
          </article>
          <article className="card">
            <p className="kicker">Teacher feedback</p>
            <h3>{student.teacher_feedback} visible feedback item(s)</h3>
            <p>Use teacher-reviewed notes to prioritise the next practice session.</p>
          </article>
        </section>
      ) : (
        <section className="grid grid-2">
          <article className="card">
            <p className="kicker">Awaiting real review data</p>
            <h3>No review items yet</h3>
            <p>Review cards will appear after students submit answers, receive scores, or get teacher feedback.</p>
          </article>
          <article className="card">
            <p className="kicker">Next step</p>
            <h3>Start a baseline practice session</h3>
            <p>{student.recommended_next_practice}</p>
          </article>
        </section>
      )}
    </>
  );
}
