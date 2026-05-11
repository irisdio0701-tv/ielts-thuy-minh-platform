import { PageHero } from "@/components/PageHero";
import { PaymentExcludedNotice } from "@/components/PaymentExcludedNotice";

export default function BillingPage() {
  return (
    <>
      <PageHero
        kicker="Billing disabled"
        title="Billing is not active in this build."
        description="Student access is managed by administrators while payment and subscription workflows remain intentionally excluded."
        aside={<p>No customer portal or checkout action is exposed here.</p>}
      />
      <PaymentExcludedNotice scope="student" reference="Student billing surface disabled." />
    </>
  );
}
