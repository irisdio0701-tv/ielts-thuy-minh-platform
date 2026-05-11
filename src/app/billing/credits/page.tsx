import { PageHero } from "@/components/PageHero";
import { PaymentExcludedNotice } from "@/components/PaymentExcludedNotice";

export default function BillingCreditsPage() {
  return (
    <>
      <PageHero
        kicker="Credit purchases disabled"
        title="Credit purchasing is not enabled."
        description="Teacher reviews, mock tests, and scoring access should be assigned through administrator-controlled workflows until payment is approved."
        aside={<p>This page does not sell credits.</p>}
      />
      <PaymentExcludedNotice scope="student" reference="Credit store disabled." />
    </>
  );
}
