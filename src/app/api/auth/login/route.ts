import { NextResponse } from "next/server";
import { dashboardForRole, type PlatformRole } from "@/modules/auth/permissions";
import { ensureUserProfileForLogin } from "@/modules/auth/userProfile";
import { isPlatformRole, isProductionRuntime } from "@/lib/auth/sessionConstants";
import { createSignedSession, setSignedSessionCookies } from "@/lib/auth/signedSession";

function safeInternalRedirectPath(value: FormDataEntryValue | null, fallback: string) {
  const candidate = value?.toString().trim();
  if (!candidate) return fallback;
  if (!candidate.startsWith("/") || candidate.startsWith("//") || candidate.includes("\\") || candidate.includes("\n")) {
    return fallback;
  }
  if (candidate.startsWith("/api/") || candidate === "/login") return fallback;
  return candidate;
}

export async function POST(request: Request) {
  const form = await request.formData();
  if (isProductionRuntime() && process.env.AUTH_ALLOW_DEVELOPMENT_LOGIN !== "true") {
    return NextResponse.json(
      { error: "Production authentication provider is not configured. Enable a real auth provider before using production login." },
      { status: 503 },
    );
  }

  const roleValue = form.get("role")?.toString() || "student";
  const role = (isPlatformRole(roleValue) ? roleValue : "student") as PlatformRole;
  const email = form.get("email")?.toString().trim().toLowerCase();
  const name = form.get("name")?.toString().trim() || null;
  if (!email) {
    return NextResponse.json({ error: "Email is required." }, { status: 400 });
  }

  const user = await ensureUserProfileForLogin({ email, role, name });
  const next = safeInternalRedirectPath(form.get("next"), dashboardForRole(role));
  const response = NextResponse.redirect(new URL(next, request.url));
  const token = createSignedSession({ userId: user.id, role });
  setSignedSessionCookies(response, token, { userId: user.id, role });
  return response;
}
