import type { PlatformRole } from "@/modules/auth/permissions";
import {
  SIGNED_SESSION_COOKIE,
  isPlaceholderSecret,
  isPlatformRole,
  isProductionRuntime,
} from "./sessionConstants";

export type EdgeSignedSession = {
  userId: string;
  role: PlatformRole;
  issuedAt: number;
  expiresAt: number;
};

const DEVELOPMENT_SESSION_SECRET = "development-only-signed-session-secret-do-not-use-in-production";
const encoder = new TextEncoder();

function getEdgeSessionSecret() {
  const configuredSecret = process.env.AUTH_SECRET || process.env.SESSION_SECRET || process.env.JWT_SECRET;
  if (!isPlaceholderSecret(configuredSecret)) return configuredSecret as string;
  if (isProductionRuntime()) return null;
  return DEVELOPMENT_SESSION_SECRET;
}

function base64UrlToBytes(value: string) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function base64UrlFromBytes(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function signPayload(secret: string, payloadSegment: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(payloadSegment));
  return base64UrlFromBytes(new Uint8Array(signature));
}

export async function verifyEdgeSignedSessionCookie(cookieValue: string | undefined | null): Promise<EdgeSignedSession | null> {
  if (!cookieValue) return null;
  const secret = getEdgeSessionSecret();
  if (!secret) return null;

  const [payloadSegment, signature, extra] = cookieValue.split(".");
  if (!payloadSegment || !signature || extra) return null;

  try {
    const expectedSignature = await signPayload(secret, payloadSegment);
    if (signature !== expectedSignature) return null;

    const payload = JSON.parse(new TextDecoder().decode(base64UrlToBytes(payloadSegment))) as Partial<EdgeSignedSession>;
    if (!payload.userId || !isPlatformRole(payload.role)) return null;
    if (!payload.expiresAt || payload.expiresAt <= Math.floor(Date.now() / 1000)) return null;
    return {
      userId: payload.userId,
      role: payload.role,
      issuedAt: Number(payload.issuedAt || 0),
      expiresAt: Number(payload.expiresAt),
    };
  } catch {
    return null;
  }
}

export { SIGNED_SESSION_COOKIE };