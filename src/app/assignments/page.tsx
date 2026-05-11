import { PageHero } from "@/components/PageHero";
import { getCurrentUserAcademyView } from "@/modules/academy/academyDb";

export default async function AssignmentsPage() {
  const view = await getCurrentUserAcademyView();

  return (
    <>
      <PageHero
        kicker="Stage 26"
        title="Homework and assignment tracking"
        description="Assigned IELTS tasks, due dates, completion status, teacher comments, and student reminders are shown from the academy database."
        aside={<p>{view.userId ? "Students see only their own assignments." : "Sign in to view assigned homework."}</p>}
      />
      <section className="panel" style={{ marginTop: 18 }}>
        <p className="kicker">Your assignments</p>
        <h2>{view.assignments.length} active records</h2>
        {view.assignments.length ? (
          <div className="grid grid-2">
            {view.assignments.map((assignment) => (
              <div className="card" key={assignment.id}>
                <span className="badge amber">{assignment.status}</span>
                <h3>{assignment.title}</h3>
                <p>Due: {assignment.dueAt || "No due date set"}</p>
                <p>{assignment.tasks.length} linked tasks</p>
              </div>
            ))}
          </div>
        ) : (
          <p>No assignments are currently assigned to this account. Once a teacher assigns practice, it will appear here.</p>
        )}
      </section>
    </>
  );
}
