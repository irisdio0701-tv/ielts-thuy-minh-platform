import { redirect } from "next/navigation";
import { PageHero } from "@/components/PageHero";
import { TeacherReviewTable } from "@/components/TeacherReviewTable";
import { getServerRole, getServerUserId } from "@/lib/auth/serverRole";

export default function TeacherReviewQueuePage({
  searchParams,
}: {
  searchParams?: { skill?: string; status?: string; student?: string; q?: string; page?: string };
}) {
  const userId = getServerUserId();
  if (!userId) redirect("/login");
  const role = getServerRole();
  if (!["teacher", "admin", "super_admin"].includes(role)) {
    return (
      <PageHero
        kicker="Access blocked"
        title="Teacher review queue is restricted."
        description="Only teacher, admin, and super admin accounts can open private Writing and Speaking review queues."
      />
    );
  }

  return (
    <>
      <PageHero
        kicker="Review queue"
        title="Prioritised teacher review tasks."
        description="Writing and Speaking submissions move here after learners submit. Teachers can open each item, add feedback, and release reviewed comments to learners."
        aside={<p>Teacher APIs require teacher/admin/super_admin. Every released review is stored as student-visible feedback.</p>}
      />
      <div className="card">
        <form className="question-bank-toolbar" action="/teacher/review-queue">
          <input name="q" defaultValue={searchParams?.q ?? ""} placeholder="Search submission, task, status, reason..." />
          <input name="student" defaultValue={searchParams?.student ?? ""} placeholder="Student ID or name" />
          <select name="skill" defaultValue={searchParams?.skill ?? "all"} aria-label="Skill filter">
            <option value="all">All skills</option>
            <option value="writing">Writing</option>
            <option value="speaking">Speaking</option>
          </select>
          <select name="status" defaultValue={searchParams?.status ?? "all"} aria-label="Status filter">
            <option value="all">All statuses</option>
            <option value="pending">pending</option>
            <option value="pending_ai">pending_ai</option>
            <option value="not_reviewed">not_reviewed</option>
            <option value="ai_feedback_ready">ai_feedback_ready</option>
            <option value="teacher_reviewed">teacher_reviewed</option>
            <option value="feedback_unavailable">feedback_unavailable</option>
          </select>
          <button type="submit">Filter queue</button>
        </form>
        <TeacherReviewTable
          skill={searchParams?.skill}
          status={searchParams?.status}
          student={searchParams?.student}
          query={searchParams?.q}
          page={Number(searchParams?.page ?? 1)}
        />
      </div>
    </>
  );
}
