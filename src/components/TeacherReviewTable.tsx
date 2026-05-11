import Link from "next/link";
import { getTeacherReviewTasks } from "@/modules/review/teacherReviewDb";

export async function TeacherReviewTable({
  skill,
  status,
  student,
  query,
  page,
}: {
  skill?: string;
  status?: string;
  student?: string;
  query?: string;
  page?: number;
}) {
  const result = await getTeacherReviewTasks({ skill, status, student, query, page, pageSize: 25 });
  const tasks = result.items;

  return (
    <>
      <div className="split-header" style={{ marginBottom: 12 }}>
        <p>
          Showing {tasks.length} of {result.total} Writing/Speaking review tasks.
          Page {result.page} / {result.totalPages}.
        </p>
        <div className="badge-list">
          <span className="badge sapphire">Teacher/admin only</span>
          <span className="badge amber">Learners cannot open this queue</span>
        </div>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Student</th>
              <th>Skill</th>
              <th>Task</th>
              <th>AI score</th>
              <th>Teacher score</th>
              <th>Priority</th>
              <th>Status</th>
              <th>Submitted / updated</th>
              <th>Reason</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {tasks.length ? tasks.map((task) => (
              <tr key={task.id}>
                <td><strong>{task.student}</strong></td>
                <td>{task.skill}</td>
                <td>{task.taskType}</td>
                <td>{task.aiScore}</td>
                <td>{task.teacherScore}</td>
                <td><span className={"badge " + (task.priority === "review" || task.priority === "high" ? "amber" : "green")}>{task.priority}</span></td>
                <td>{task.status}</td>
                <td>{task.updatedAt.toLocaleString()}</td>
                <td>{task.reason}</td>
                <td><Link className="button secondary" href={task.reviewUrl}>Open review</Link></td>
              </tr>
            )) : (
              <tr>
                <td colSpan={10}>No matching teacher review tasks. New Writing and Speaking submissions will appear here after learners submit.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
