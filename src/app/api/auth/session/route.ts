import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SIGNED_SESSION_COOKIE } from "@/lib/auth/sessionConstants";
import { verifySignedSession } from "@/lib/auth/signedSession";

export async function GET() {
  const cookieStore = cookies();
  const session = verifySignedSession(cookieStore.get(SIGNED_SESSION_COOKIE)?.value);
  return NextResponse.json({
    authenticated: Boolean(session),
    role: session?.role ?? null,
    userId: session?.userId ?? null,
    expiresAt: session?.expiresAt ?? null,
  });
}