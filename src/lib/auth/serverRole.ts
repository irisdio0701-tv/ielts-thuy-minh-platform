import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { PlatformRole } from "@/modules/auth/permissions";
import { LEGACY_ROLE_COOKIE, LEGACY_SESSION_COOKIE, SIGNED_SESSION_COOKIE, isPlatformRole } from "./sessionConstants";
import { verifySignedSession } from "./signedSession";

function readVerifiedSession() {
  const cookieStore = cookies();
  const signed = verifySignedSession(cookieStore.get(SIGNED_SESSION_COOKIE)?.value);
  if (signed) return signed;

  if (process.env.AUTH_ALLOW_LEGACY_UNSIGNED_COOKIES === "true") {
    const userId = cookieStore.get(LEGACY_SESSION_COOKIE)?.value || null;
    const roleValue = cookieStore.get(LEGACY_ROLE_COOKIE)?.value || "student";
    const role = isPlatformRole(roleValue) ? roleValue : "student";
    if (userId) return { userId, role, issuedAt: 0, expiresAt: 0 };
  }

  return null;
}

export function getServerRole() {
  return readVerifiedSession()?.role || "student";
}

export function getServerUserId() {
  return readVerifiedSession()?.userId || null;
}

export function requireAnyRole(allowed: PlatformRole[]) {
  const userId = getServerUserId();
  const role = getServerRole();
  if (!userId) return { ok: false as const, response: NextResponse.json({ error: "Authentication required." }, { status: 401 }) };
  if (!allowed.includes(role)) return { ok: false as const, response: NextResponse.json({ error: "You do not have permission to access this resource." }, { status: 403 }) };
  return { ok: true as const, userId, role };
}
