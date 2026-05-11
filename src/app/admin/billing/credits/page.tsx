import { PageHero } from "@/components/PageHero";
import { PaymentExcludedNotice } from "@/components/PaymentExcludedNotice";

export default function AdminCreditsPage() {
  return (
    <>
      <PageHero
        kicker="Credit controls disabled"
        title="Paid credit workflows are not enabled."
        description="Do not grant paid credits from this UI until payment, refunds, entitlement rules, and audit policy are fully approved."
        aside={<p>Learning access can still be assigned through non-payment admin workflows.</p>}
      />
      <PaymentExcludedNotice scope="admin" reference="Paid credit controls disabled." />
    </>
  );
}
