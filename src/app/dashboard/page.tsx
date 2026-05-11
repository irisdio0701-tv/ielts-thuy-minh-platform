import { getStudentDashboardData } from "@/modules/dashboard/managementData";

export default async function StudentDashboardPage() {
  const data = await getStudentDashboardData();
  return (
    <>
      <section className="page-hero">
        <p className="kicker">Student Dashboard</p>
        <h1>Your IELTS Study Hub</h1>
        <p>Start practice, resume mock tests, view band progress, and review teacher feedback when records are available.</p>
        <div className="btn-row">
          <a className="button" href="/question-bank">Start Practice</a>
          <a className="button secondary" href="/mock-test">Start Mock Test</a>
        </div>
      </section>
      <section className="grid grid-2">
        <article className="panel">
          <h2>Recommended Next Practice</h2>
          <p>{data.recommended_next_practice}</p>
        </article>
        <article className="panel">
          <h2>Courses</h2>
          <p>{data.empty_state}</p>
        </article>
      </section>
    </>
  );
}
