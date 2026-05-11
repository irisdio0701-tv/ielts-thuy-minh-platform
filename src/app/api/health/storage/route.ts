import { NextResponse } from "next/server";
import { ok } from "@/lib/apiResponse";
import { diagnosticsAllowed, publicDiagnostics } from "@/lib/healthDiagnostics";
import { validateStorageConfig } from "@/lib/storage";

export function GET(request: Request) {
  const validation = validateStorageConfig();
  const includeDiagnostics = diagnosticsAllowed(request);
  return NextResponse.json(
    ok({
      service: "storage",
      status: validation.ok ? "configured" : "not_ready",
      provider: process.env.STORAGE_PROVIDER || "not_configured",
      publicDeliveryConfigured: Boolean(process.env.CDN_BASE_URL || process.env.STORAGE_PUBLIC_BASE_URL),
      signedUrlsRequired: true,
      privateCacheAllowed: false,
      errors: includeDiagnostics ? validation.errors : publicDiagnostics(validation.errors),
      warnings: includeDiagnostics ? validation.warnings : publicDiagnostics(validation.warnings),
      timestamp: new Date().toISOString(),
    }),
    { status: validation.ok ? 200 : 503 },
  );
}
