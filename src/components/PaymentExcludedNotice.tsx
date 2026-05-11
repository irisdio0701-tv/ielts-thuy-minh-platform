type PaymentExcludedNoticeProps = {
  scope?: "student" | "admin" | "public";
  reference?: string;
};

export function PaymentExcludedNotice({ scope = "public", reference }: PaymentExcludedNoticeProps) {
  const isAdmin = scope === "admin";

  return (
    <section className="card">
      <p className="kicker">Payment intentionally excluded</p>
      <h2>{isAdmin ? "Billing controls are disabled for production readiness." : "Online payment is not enabled."}</h2>
      <p>
        This IELTS platform is currently focused on learning workflows, content quality, teacher review, scoring,
        storage, and deployment readiness. Payment, subscription, checkout, invoices, and credit purchase flows are
        intentionally hidden until a real payment provider is configured and legally approved.
      </p>
      <ul className="feature-list">
        <li>No card details are collected on this page.</li>
        <li>No subscription or credit entitlement is granted from this page.</li>
        <li>Production access should be assigned by an authorised administrator until payment is formally enabled.</li>
        <li>When payment is enabled later, provider keys, webhook signatures, refund rules, and audit logs must be verified first.</li>
      </ul>
      {reference ? <p className="muted">Reference: {reference}</p> : null}
    </section>
  );
}
