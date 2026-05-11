import { requireAnyRole } from "@/lib/auth/serverRole";
import { paymentDisabledResponse } from "@/modules/stage11/paymentDisabled";

function disabledForAdmin() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  return paymentDisabledResponse("admin:webhook-events");
}

export function GET() {
  return disabledForAdmin();
}

export function POST() {
  return disabledForAdmin();
}

export function PATCH() {
  return disabledForAdmin();
}
