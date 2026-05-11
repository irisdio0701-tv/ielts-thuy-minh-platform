import { requireAnyRole } from "@/lib/auth/serverRole";
import { paymentDisabledResponse } from "@/modules/stage11/paymentDisabled";

function disabledForAuthenticatedUser() {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  return paymentDisabledResponse("entitlements");
}

export function GET() {
  return disabledForAuthenticatedUser();
}

export function POST() {
  return disabledForAuthenticatedUser();
}
