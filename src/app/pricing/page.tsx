import { PageHero } from "@/components/PageHero";
import { PaymentExcludedNotice } from "@/components/PaymentExcludedNotice";

export default function PricingPage() {
  return (
    <>
      <PageHero
        kicker="Pricing hidden"
        title="Payment is intentionally excluded from this production build."
        description="The learning platform can continue using administrator-assigned access while payment, checkout, subscriptions, and invoices remain disabled."
        aside={<p>Enable payment only after provider credentials, webhook verification, legal policy, refunds, and audit logs are ready.</p>}
      />
      <PaymentExcludedNotice scope="public" reference="Production readiness: payment excluded." />
    </>
  );
}
