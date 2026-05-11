import { validateStorageConfig } from "@/lib/storage";

const result = validateStorageConfig();

console.log(
  JSON.stringify(
    {
      ok: result.ok,
      provider: process.env.STORAGE_PROVIDER || "not_configured",
      appEnv: process.env.APP_ENV || process.env.NODE_ENV || "development",
      errors: result.errors,
      warnings: result.warnings,
      publicDeliveryConfigured: Boolean(process.env.CDN_BASE_URL || process.env.STORAGE_PUBLIC_BASE_URL),
      signedUrlExpiresSeconds: Number(process.env.SIGNED_URL_EXPIRES_SECONDS || 900),
    },
    null,
    2,
  ),
);

if (!result.ok) {
  process.exit(1);
}
