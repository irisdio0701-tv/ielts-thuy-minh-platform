import { NextResponse } from "next/server";
import { clearSessionCookies } from "@/lib/auth/signedSession";

export async function POST(request: Request) {
  const response = NextResponse.redirect(new URL("/login", request.url));
  clearSessionCookies(response);
  return response;
}