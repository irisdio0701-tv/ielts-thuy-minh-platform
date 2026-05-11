import { PageHero } from "@/components/PageHero";
import { PaymentExcludedNotice } from "@/components/PaymentExcludedNotice";

export default function AdminWebhooksPage() {
  return (
    <>
      <PageHero
        kicker="Payment webhooks disabled"
        title="Billing webhook monitoring is not active."
        description="Webhook processing must stay disabled until a real provider, signature secret, retry policy, and audit trail are configured."
        aside={<p>No payment webhook is treated as production-ready.</p>}
      />
      <PaymentExcludedNotice scope="admin" reference="Payment webhook UI disabled." />
    </>
  );
}
