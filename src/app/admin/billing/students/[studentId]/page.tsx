import { PageHero } from "@/components/PageHero";
import { PaymentExcludedNotice } from "@/components/PaymentExcludedNotice";

export default function AdminStudentBillingPage({ params }: { params: { studentId: string } }) {
  return (
    <>
      <PageHero
        kicker="Student billing disabled"
        title={"Payment view disabled for " + params.studentId}
        description="Billing inspection and paid entitlement actions are intentionally hidden in this production readiness build."
        aside={<p>Use role-scoped student management pages for learning access.</p>}
      />
      <PaymentExcludedNotice scope="admin" reference="Student billing view disabled." />
    </>
  );
}
