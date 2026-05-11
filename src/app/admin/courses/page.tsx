import { getAdminCourses } from "@/modules/courses/courseDb";
import { uiText } from "@/modules/shared/uiText";

const courseSteps = [
  uiText.courses.academicOrGeneral,
  uiText.courses.studySchedule,
  uiText.courses.permissions,
];

function badge(status: string) {
  const cls = status.includes("published") || status.includes("active") ? "green" : status.includes("draft") ? "amber" : "";
  return <span className={"badge " + cls}>{status}</span>;
}

export default async function AdminCoursesPage() {
  const courses = await getAdminCourses();
  return (
    <>
      <section className="page-hero friendly-course-hero">
        <div>
          <p className="kicker">{uiText.courses.eyebrow}</p>
          <h1>{uiText.courses.title}</h1>
          <p>{uiText.courses.description}</p>
          <div className="btn-row">
            <a className="button" href="#course-form">{uiText.actions.createCourse}</a>
            <a className="button secondary" href="#active-cohorts">
              {uiText.actions.viewActiveCohorts}
            </a>
          </div>
        </div>
      </section>

      <section className="grid grid-2 friendly-course-layout">
        <article className="panel friendly-form-panel" id="course-form">
          <p className="kicker">{uiText.courses.basicSetup}</p>
          <h2>{uiText.courses.courseInformation}</h2>
          <p>{uiText.courses.courseInformationDescription}</p>

          <form action="/api/admin/courses" method="post">
            <label className="friendly-field">
              <span>Course title</span>
              <input name="title" required placeholder="IELTS Academic Band 7.0 Intensive" />
            </label>
            <label className="friendly-field">
              <span>IELTS module</span>
              <select name="module" defaultValue="Academic">
                <option>Academic</option>
                <option>General Training</option>
                <option>Focused skill sprint</option>
              </select>
            </label>
            <label className="friendly-field">
              <span>Target band</span>
              <input name="targetBand" inputMode="decimal" placeholder="7.0" />
            </label>
            <label className="friendly-field">
              <span>Teacher owner</span>
              <input name="teacherId" placeholder="Teacher user ID" />
            </label>
            <label className="friendly-field">
              <span>Internal note</span>
              <textarea name="note" placeholder={uiText.courses.notePlaceholder} />
            </label>

            <div className="btn-row">
              <button type="submit">{uiText.actions.saveCourse}</button>
              <a className="button secondary" href="/admin/content-review">{uiText.actions.preview}</a>
            </div>
          </form>
        </article>

        <aside className="friendly-course-guide">
          <p className="kicker">Before Publishing</p>
          <h2>{uiText.courses.classesAssignmentsProgress}</h2>
          {courseSteps.map((step, index) => (
            <div className="friendly-step" key={step}>
              <span>{index + 1}</span>
              <p>{step}</p>
            </div>
          ))}
          <div className="friendly-empty-state" id="active-cohorts">
            <strong>{courses.length ? `${courses.length} course draft(s) in the production store.` : "No active cohorts yet."}</strong>
            <p>Create a course shell first, then attach students, teachers, lessons, and mock tests.</p>
          </div>
        </aside>
      </section>

      <section className="panel">
        <h2>Course Drafts and Active Cohorts</h2>
        {courses.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Course</th><th>Module</th><th>Target band</th><th>Status</th><th>Teacher</th><th>Students</th></tr>
              </thead>
              <tbody>
                {courses.map((course) => (
                  <tr key={course.id}>
                    <td>{course.title}</td>
                    <td>{course.module}</td>
                    <td>{course.targetBand ?? "Not set"}</td>
                    <td>{badge(course.status)}</td>
                    <td>{course.teacherId || "Unassigned"}</td>
                    <td>{course.enrollmentCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>No persisted courses are available yet.</p>
        )}
      </section>
    </>
  );
}
