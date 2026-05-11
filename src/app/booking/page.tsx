import { PageHero } from "@/components/PageHero";
import { getCurrentUserAcademyView } from "@/modules/academy/academyDb";

export default async function BookingPage() {
  const view = await getCurrentUserAcademyView();

  return (
    <>
      <PageHero
        kicker="Stage 24"
        title="Teacher consultation bookings"
        description="Writing and Speaking review sessions are loaded from persisted teacher booking records. Calendar provider integration remains configurable."
        aside={<p>Booking changes require audit logs and timezone-safe handling.</p>}
      />
      <section className="panel" style={{ marginTop: 18 }}>
        <p className="kicker">Your booking records</p>
        <h2>{view.bookings.length} scheduled sessions</h2>
        {view.bookings.length ? (
          <div className="grid grid-2">
            {view.bookings.map((booking) => (
              <div className="card" key={booking.id}>
                <span className="badge blue">{booking.status}</span>
                <h3>{booking.sessionType}</h3>
                <p>Starts: {booking.startsAt}</p>
                <p>Timezone: {booking.timezone}</p>
              </div>
            ))}
          </div>
        ) : (
          <p>No consultation bookings are currently assigned to this account.</p>
        )}
      </section>
    </>
  );
}
