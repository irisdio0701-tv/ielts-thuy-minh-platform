import type { PlatformRole } from "@/modules/auth/permissions";

export const SIGNED_SESSION_COOKIE = "platform_signed_session";
export const LEGACY_SESSION_COOKIE = "platform_session";
export const LEGACY_ROLE_COOKIE = "platform_role";

export const PLATFORM_SESSION_ROLES: PlatformRole[] = ["student", "teacher", "admin", "super_admin"];

export function isPlatformRole(value: unknown): value is PlatformRole {
  return typeof value === "string" && PLATFORM_SESSION_ROLES.includes(value as PlatformRole);
}

export function isPlaceholderSecret(value: string | undefined | null) {
  if (!value) return true;
  const normalized = value.trim().toLowerCase();
  return (
    normalized.length < 24 ||
    normalized.includes("replace-with") ||
    normalized.includes("change-me") ||
    normalized.includes("placeholder")
  );
}

export function isProductionRuntime() {
  return process.env.NODE_ENV === "production" || process.env.APP_ENV === "production";
}

export function getSessionTtlSeconds() {
  const value = Number(process.env.PLATFORM_SESSION_TTL_SECONDS || 60 * 60 * 24 * 7);
  if (!Number.isFinite(value) || value <= 0) return 60 * 60 * 24 * 7;
  return Math.floor(value);
}