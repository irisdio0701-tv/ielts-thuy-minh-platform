import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { validateStorageConfig } from "@/lib/storage";

export async function GET() {
  const auth = requireAnyRole(["teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const validation = validateStorageConfig();

  return NextResponse.json({
    ok: validation.ok,
    provider: process.env.STORAGE_PROVIDER || "not_configured",
    appEnv: process.env.APP_ENV || process.env.NODE_ENV || "development",
    publicDeliveryConfigured: Boolean(process.env.CDN_BASE_URL || process.env.STORAGE_PUBLIC_BASE_URL),
    signedUrlExpiresSeconds: Number(process.env.SIGNED_URL_EXPIRES_SECONDS || 900),
    errors: validation.errors,
    warnings: validation.warnings,
  });
}

