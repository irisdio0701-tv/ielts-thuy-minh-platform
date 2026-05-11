import { PageHero } from "@/components/PageHero";
import { PaymentExcludedNotice } from "@/components/PaymentExcludedNotice";

export default function AdminSubscriptionsPage() {
  return (
    <>
      <PageHero
        kicker="Subscriptions disabled"
        title="Subscription management is excluded."
        description="Subscription states, renewals, cancellations, and provider-sync controls remain hidden until real payment infrastructure is approved."
        aside={<p>No subscription state should be considered live.</p>}
      />
      <PaymentExcludedNotice scope="admin" reference="Subscription controls disabled." />
    </>
  );
}
