import { PageHero } from "@/components/PageHero";
import { getCurrentUserAcademyView } from "@/modules/academy/academyDb";

export default async function ClassesPage() {
  const view = await getCurrentUserAcademyView();

  return (
    <>
      <PageHero
        kicker="Stage 25"
        title="Live classes and webinar schedule"
        description="Live IELTS classes, attendance resources, replay links, and follow-up practice are shown only when provider-backed records exist."
        aside={<p>Private class recordings must not be public.</p>}
      />
      <section className="panel" style={{ marginTop: 18 }}>
        <p className="kicker">Class schedule</p>
        <h2>{view.liveClasses.length} upcoming records</h2>
        {view.liveClasses.length ? (
          <div className="grid grid-2">
            {view.liveClasses.map((event) => (
              <div className="card" key={event.id}>
                <span className="badge green">{event.status}</span>
                <h3>{event.title}</h3>
                <p>Starts: {event.startsAt || "Time not set"}</p>
                <p>{event.resources.length} attached resources</p>
              </div>
            ))}
          </div>
        ) : (
          <p>No live classes are scheduled yet. Once a teacher publishes a class event, it will appear here.</p>
        )}
      </section>
    </>
  );
}
