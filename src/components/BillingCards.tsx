import { PaymentExcludedNotice } from "@/components/PaymentExcludedNotice";

function PaymentDisabledCard({ title, reference }: { title: string; reference: string }) {
  return (
    <section className="card">
      <p className="kicker">Payment excluded</p>
      <h2>{title}</h2>
      <PaymentExcludedNotice scope="admin" reference={reference} />
    </section>
  );
}

export function PricingPlanCards() {
  return <PaymentDisabledCard title="Pricing plans are not enabled." reference="Pricing plan cards disabled." />;
}

export function FeatureComparisonTable() {
  return <PaymentDisabledCard title="Plan feature comparison is not enabled." reference="Feature comparison disabled." />;
}

export function CreditPackCards() {
  return <PaymentDisabledCard title="Credit packs are not enabled." reference="Credit pack cards disabled." />;
}

export function BillingSummaryPanel() {
  return <PaymentDisabledCard title="Billing summary is not enabled." reference="Billing summary disabled." />;
}

export function CreditBalancePanel() {
  return <PaymentDisabledCard title="Credit balances are not enabled." reference="Credit balance panel disabled." />;
}

export function UsageMetersPanel() {
  return <PaymentDisabledCard title="Paid usage meters are not enabled." reference="Usage meters disabled." />;
}

export function BillingHistoryTable() {
  return <PaymentDisabledCard title="Billing history is not enabled." reference="Billing history disabled." />;
}

export function InvoiceTable() {
  return <PaymentDisabledCard title="Invoices are not enabled." reference="Invoice table disabled." />;
}

export function CreditLedgerTable() {
  return <PaymentDisabledCard title="Credit ledger is not enabled." reference="Credit ledger disabled." />;
}

export function ReservationTable() {
  return <PaymentDisabledCard title="Credit reservations are not enabled." reference="Reservation table disabled." />;
}

export function AdminBillingPanel() {
  return <PaymentDisabledCard title="Admin billing is not enabled." reference="Admin billing panel disabled." />;
}

export function CouponTable() {
  return <PaymentDisabledCard title="Coupons are not enabled." reference="Coupon table disabled." />;
}

export function WebhookEventsTable() {
  return <PaymentDisabledCard title="Billing webhooks are not enabled." reference="Webhook events table disabled." />;
}

export function BillingSecurityNotes() {
  return <PaymentDisabledCard title="Payment security notes are hidden until payment is configured." reference="Billing security notes disabled." />;
}
