import { NextResponse } from "next/server";
import { fail } from "@/lib/apiResponse";

export function paymentDisabledResponse(area: string) {
  return NextResponse.json(
    {
      ...fail("PAYMENT_DISABLED", "Payment, subscription, checkout, invoice, coupon, credit purchase, and billing webhook workflows are intentionally disabled in this production readiness build."),
      meta: {
        area,
        paymentExcluded: true,
        safeAction: "Use administrator-assigned learning access until a real payment provider is configured and approved.",
      },
    },
    { status: 503 },
  );
}
