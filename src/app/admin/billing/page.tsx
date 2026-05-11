import { PageHero } from "@/components/PageHero";
import { PaymentExcludedNotice } from "@/components/PaymentExcludedNotice";

export default function AdminBillingPage() {
  return (
    <>
      <PageHero
        kicker="Admin billing disabled"
        title="Payment operations are excluded from this production build."
        description="This page intentionally avoids subscription, checkout, invoice, webhook, coupon, and credit purchase controls until a provider is formally configured."
        aside={<p>Use administrator-assigned access instead of payment entitlements.</p>}
      />
      <PaymentExcludedNotice scope="admin" reference="Admin billing surface disabled." />
    </>
  );
}
