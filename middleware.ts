import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { canAccessPath, dashboardForRole } from "@/modules/auth/permissions";
import { SIGNED_SESSION_COOKIE, verifyEdgeSignedSessionCookie } from "@/lib/auth/edgeSignedSession";

function canAccessProtectedApi(role: string, path: string) {
  if (path.startsWith("/api/admin")) return role === "admin" || role === "super_admin";
  if (path.startsWith("/api/teacher")) return role === "teacher" || role === "admin" || role === "super_admin";
  if (path.startsWith("/api/student")) return Boolean(role);
  if (path.startsWith("/api/ai/logs") || path.startsWith("/api/ai/test")) return role === "admin" || role === "super_admin";
  if (path.startsWith("/api/ai/audio/tts")) return role === "teacher" || role === "admin" || role === "super_admin";
  if (path.startsWith("/api/ai")) return Boolean(role);
  if (path.startsWith("/api/speaking")) return Boolean(role);
  return true;
}

const protectedStudentPagePrefixes = [
  "/analytics",
  "/assignments",
  "/book-library",
  "/booking",
  "/certificates",
  "/classes",
  "/community",
  "/grammar-academy",
  "/listening-lab",
  "/mock-test",
  "/notifications",
  "/onboarding",
  "/placement",
  "/portfolio",
  "/practice",
  "/practice-queue",
  "/privacy",
  "/question-bank",
  "/quests",
  "/reading-lab",
  "/review-center",
  "/speaking-examiner",
  "/speaking-lab",
  "/study-plan",
  "/support",
  "/vocabulary",
  "/writing-correction",
  "/writing-studio",
];

function isProtectedStudentPage(path: string) {
  if (path.startsWith("/certificates/verify")) return false;
  return protectedStudentPagePrefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const paymentUiPath =
    path.startsWith("/billing") ||
    path.startsWith("/admin/billing") ||
    path === "/pricing";
  if (paymentUiPath && process.env.NEXT_PUBLIC_ENABLE_PAYMENT_UI !== "true") {
    const url = request.nextUrl.clone();
    url.pathname = "/ielts-general-online";
    url.searchParams.set("payment", "excluded");
    return NextResponse.redirect(url);
  }

  const protectedPath =
    path.startsWith("/admin") ||
    path.startsWith("/teacher") ||
    path.startsWith("/dashboard") ||
    isProtectedStudentPage(path) ||
    path.startsWith("/api/admin") ||
    path.startsWith("/api/teacher") ||
    path.startsWith("/api/student") ||
    path.startsWith("/api/ai") ||
    path.startsWith("/api/speaking");

  if (!protectedPath) return NextResponse.next();

  const session = await verifyEdgeSignedSessionCookie(request.cookies.get(SIGNED_SESSION_COOKIE)?.value);

  if (!session) {
    if (path.startsWith("/api/")) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", path);
    const response = NextResponse.redirect(url);
    response.cookies.delete(SIGNED_SESSION_COOKIE);
    return response;
  }

  if (path.startsWith("/api/") && !canAccessProtectedApi(session.role, path)) {
    return NextResponse.json({ error: "Access denied." }, { status: 403 });
  }

  if (path.startsWith("/api/")) return NextResponse.next();

  if (!canAccessPath(session.role, path)) {
    const url = request.nextUrl.clone();
    url.pathname = "/access-denied";
    url.searchParams.set("dashboard", dashboardForRole(session.role));
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/teacher/:path*",
    "/dashboard/:path*",
    "/analytics/:path*",
    "/assignments/:path*",
    "/book-library/:path*",
    "/booking/:path*",
    "/certificates/:path*",
    "/classes/:path*",
    "/community/:path*",
    "/grammar-academy/:path*",
    "/listening-lab/:path*",
    "/mock-test/:path*",
    "/notifications/:path*",
    "/onboarding/:path*",
    "/placement/:path*",
    "/portfolio/:path*",
    "/practice/:path*",
    "/practice-queue/:path*",
    "/privacy/:path*",
    "/question-bank/:path*",
    "/quests/:path*",
    "/reading-lab/:path*",
    "/review-center/:path*",
    "/speaking-examiner/:path*",
    "/speaking-lab/:path*",
    "/study-plan/:path*",
    "/support/:path*",
    "/vocabulary/:path*",
    "/writing-correction/:path*",
    "/writing-studio/:path*",
    "/api/admin/:path*",
    "/api/teacher/:path*",
    "/api/student/:path*",
    "/api/ai/:path*",
    "/api/speaking/:path*",
    "/billing/:path*",
    "/pricing",
  ],
};
