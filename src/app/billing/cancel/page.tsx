import { PageHero } from "@/components/PageHero";
import { PaymentExcludedNotice } from "@/components/PaymentExcludedNotice";

export default function BillingCancelPage() {
  return (
    <>
      <PageHero
        kicker="Checkout unavailable"
        title="Checkout is disabled."
        description="No payment session is active because payment is intentionally excluded from this production readiness build."
        aside={<p>No credits or entitlements are granted from checkout pages.</p>}
      />
      <PaymentExcludedNotice scope="student" reference="Checkout cancel route disabled." />
    </>
  );
}
