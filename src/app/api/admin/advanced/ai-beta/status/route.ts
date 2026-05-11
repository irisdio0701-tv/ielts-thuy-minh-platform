import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { ok } from "@/lib/apiResponse";

export function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  return NextResponse.json(ok({
    enabled: false,
    productionEnabled: false,
    providerArchitectureReady: true,
    flag: "AI_TEACHER_ENABLED",
    reason: "Production AI remains credential-gated until environment variables, rate limits, audit logging, teacher escalation, and admin approval are verified.",
    chatBuilt: true,
  }));
}
