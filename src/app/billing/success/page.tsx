import { PageHero } from "@/components/PageHero";
import { PaymentExcludedNotice } from "@/components/PaymentExcludedNotice";

export default function BillingSuccessPage() {
  return (
    <>
      <PageHero
        kicker="Checkout disabled"
        title="No payment has been processed."
        description="This route is retained only as a safe disabled checkout state. Payment processing is intentionally excluded."
        aside={<p>Access is never granted from this page.</p>}
      />
      <PaymentExcludedNotice scope="student" reference="Checkout success route disabled." />
    </>
  );
}

