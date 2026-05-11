import { PageHero } from "@/components/PageHero";
import { PaymentExcludedNotice } from "@/components/PaymentExcludedNotice";

export default function AdminCouponsPage() {
  return (
    <>
      <PageHero
        kicker="Coupons disabled"
        title="Coupon management is not active."
        description="Coupon, promotion, and discount workflows are hidden until payment is approved for production."
        aside={<p>No student-facing coupon validation should be treated as live.</p>}
      />
      <PaymentExcludedNotice scope="admin" reference="Coupon controls disabled." />
    </>
  );
}
