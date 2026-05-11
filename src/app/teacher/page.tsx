import { getTeacherDashboardData } from "@/modules/dashboard/managementData";

export default async function TeacherDashboardPage() {
  const data = await getTeacherDashboardData();
  return (
    <>
      <section className="page-hero">
        <p className="kicker">Teacher Dashboard</p>
        <h1>Review, Feedback, and Class Progress</h1>
        <p>Teachers can review writing submissions, speaking recordings, answer key issues, and imported content awaiting approval.</p>
      </section>
      <section className="grid grid-2">
        <article className="panel">
          <h2>Review Queue</h2>
          <ul>{data.review_queue.map((item) => <li key={item}>{item}</li>)}</ul>
        </article>
        <article className="panel">
          <h2>Assigned Students</h2>
          <p>{data.empty_state}</p>
        </article>
      </section>
    </>
  );
}
