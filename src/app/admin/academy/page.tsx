import { PageHero } from "@/components/PageHero";
import { getAcademyOperationsSummary } from "@/modules/academy/academyDb";

export default async function AcademyAdminPage() {
  const summary = await getAcademyOperationsSummary();
  const stats = [
    { label: "Courses", value: summary.totals.courses },
    { label: "Cohorts", value: summary.totals.cohorts },
    { label: "Bookings", value: summary.totals.bookings },
    { label: "Assignments", value: summary.totals.assignments },
  ];

  return (
    <>
      <PageHero
        kicker="Stages 22-26"
        title="Academy operations dashboard"
        description="Academy operations now read from persisted course, cohort, booking, live class, and assignment records with operational review gates."
        aside={<p>Empty sections mean no production records have been created or imported yet.</p>}
      />
      <section className="grid grid-4" style={{ marginTop: 18 }}>
        {stats.map((stat) => (
          <div className="card" key={stat.label}>
            <p className="kicker">{stat.label}</p>
            <h2>{stat.value}</h2>
          </div>
        ))}
      </section>
      <section className="panel" style={{ marginTop: 18 }}>
        <p className="kicker">Courses</p>
        <h2>Course records</h2>
        {summary.courses.length ? (
          <div className="grid grid-2">
            {summary.courses.slice(0, 8).map((course) => (
              <div className="card" key={course.id}>
                <span className="badge blue">{course.status}</span>
                <h3>{course.title}</h3>
                <p>{course.module} {course.targetBand ? `- target band ${course.targetBand}` : ""}</p>
                <p>{course.enrollmentCount} enrolled students</p>
              </div>
            ))}
          </div>
        ) : (
          <p>No course records are stored yet. Create courses through the admin course manager or import workflow.</p>
        )}
      </section>
      <section className="grid grid-3" style={{ marginTop: 18 }}>
        <div className="panel">
          <p className="kicker">Cohorts</p>
          <h2>{summary.totals.cohorts}</h2>
          <p>Cohort records available for teacher assignment and progress tracking.</p>
        </div>
        <div className="panel">
          <p className="kicker">Live classes</p>
          <h2>{summary.totals.liveClasses}</h2>
          <p>Live class events are shown only after a provider-backed schedule is stored.</p>
        </div>
        <div className="panel">
          <p className="kicker">Operations note</p>
          <h2>Database-backed</h2>
          <p>{summary.message}</p>
        </div>
      </section>
    </>
  );
}

