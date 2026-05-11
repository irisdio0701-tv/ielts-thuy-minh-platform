import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextResponse } from "next/server";
import type { PlatformRole } from "@/modules/auth/permissions";
import {
  LEGACY_ROLE_COOKIE,
  LEGACY_SESSION_COOKIE,
  SIGNED_SESSION_COOKIE,
  getSessionTtlSeconds,
  isPlaceholderSecret,
  isPlatformRole,
  isProductionRuntime,
} from "./sessionConstants";

export type SignedPlatformSession = {
  userId: string;
  role: PlatformRole;
  issuedAt: number;
  expiresAt: number;
};

const DEVELOPMENT_SESSION_SECRET = "development-only-signed-session-secret-do-not-use-in-production";

function getSessionSecret() {
  const configuredSecret = process.env.AUTH_SECRET || process.env.SESSION_SECRET || process.env.JWT_SECRET;
  if (!isPlaceholderSecret(configuredSecret)) return configuredSecret as string;

  if (isProductionRuntime()) {
    throw new Error("AUTH_SECRET is missing. Add a strong server-only auth secret before using production sessions.");
  }

  return DEVELOPMENT_SESSION_SECRET;
}

function encodeBase64Url(value: string | Buffer) {
  return Buffer.from(value).toString("base64url");
}

function decodeBase64Url(value: string) {
  return Buffer.from(value, "base64url").toString("utf8");
}

function signPayload(payloadSegment: string) {
  return createHmac("sha256", getSessionSecret()).update(payloadSegment).digest("base64url");
}

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function createSignedSession(input: { userId: string; role: PlatformRole }) {
  const ttlSeconds = getSessionTtlSeconds();
  const now = Math.floor(Date.now() / 1000);
  const payload: SignedPlatformSession = {
    userId: input.userId,
    role: input.role,
    issuedAt: now,
    expiresAt: now + ttlSeconds,
  };
  const payloadSegment = encodeBase64Url(JSON.stringify(payload));
  const signature = signPayload(payloadSegment);
  return `${payloadSegment}.${signature}`;
}

export function verifySignedSession(token: string | undefined | null): SignedPlatformSession | null {
  if (!token) return null;
  const [payloadSegment, signature, extra] = token.split(".");
  if (!payloadSegment || !signature || extra) return null;

  try {
    const expectedSignature = signPayload(payloadSegment);
    if (!safeEqual(signature, expectedSignature)) return null;

    const payload = JSON.parse(decodeBase64Url(payloadSegment)) as Partial<SignedPlatformSession>;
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

export function setSignedSessionCookies(response: NextResponse, sessionToken: string, legacy: { userId: string; role: PlatformRole }) {
  const ttlSeconds = getSessionTtlSeconds();
  const options = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isProductionRuntime(),
    path: "/",
    maxAge: ttlSeconds,
  };

  response.cookies.set(SIGNED_SESSION_COOKIE, sessionToken, options);
  response.cookies.set(LEGACY_SESSION_COOKIE, legacy.userId, options);
  response.cookies.set(LEGACY_ROLE_COOKIE, legacy.role, options);
}

export function clearSessionCookies(response: NextResponse) {
  response.cookies.delete(SIGNED_SESSION_COOKIE);
  response.cookies.delete(LEGACY_SESSION_COOKIE);
  response.cookies.delete(LEGACY_ROLE_COOKIE);
}