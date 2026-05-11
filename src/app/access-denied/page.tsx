export default function AccessDeniedPage({ searchParams }: { searchParams?: { dashboard?: string } }) {
  return (
    <section className="page-hero">
      <p className="kicker">Access Denied</p>
      <h1>You do not have permission to view this page.</h1>
      <p>Your account role does not allow access to this area. Return to the correct dashboard or contact an administrator.</p>
      <a className="button" href={searchParams?.dashboard ?? "/ielts-general-online"}>Return to Dashboard</a>
    </section>
  );
}
