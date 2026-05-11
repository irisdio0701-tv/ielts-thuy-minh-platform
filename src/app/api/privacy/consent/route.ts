import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getCurrentUserConsentHistory, saveCurrentUserConsent } from "@/modules/privacy/consentDb";

async function readBody(request: Request) {
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("application/json")) return (await request.json().catch(() => ({}))) as Record<string, unknown>;
  return Object.fromEntries((await request.formData().catch(() => new FormData())).entries());
}

export async function GET() {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const result = await getCurrentUserConsentHistory();
  return NextResponse.json(ok(result));
}

export async function POST(request: Request) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = await readBody(request);
  const consentKey = typeof body.consentKey === "string" ? body.consentKey.trim() : "";
  const rawValue = body.consentValue ?? body.enabled;
  const consentValue = rawValue === true || rawValue === "true" || rawValue === "on" || rawValue === "1";

  if (!consentKey) return NextResponse.json(fail("INVALID_CONSENT_KEY", "consentKey is required."), { status: 400 });

  const result = await saveCurrentUserConsent({
    consentKey,
    consentValue,
    source: typeof body.source === "string" ? body.source : "privacy_center",
    metadata: { userAgent: request.headers.get("user-agent") || null },
  });

  if (!result.ok) return NextResponse.json(fail(result.code, result.message), { status: result.code === "CONSENT_STORE_NOT_MIGRATED" ? 503 : 400 });
  return NextResponse.json(ok({ record: result.record, source: "production_privacy_consent_store" }), { status: 201 });
}
