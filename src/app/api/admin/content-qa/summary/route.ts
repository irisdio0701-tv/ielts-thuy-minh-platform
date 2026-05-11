import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { ok } from "@/lib/apiResponse";
import { buildContentQaSummary } from "@/modules/review/contentReviewSystem";

export function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  return NextResponse.json(ok({ summary: buildContentQaSummary(), source: "content_review_rules" }));
}
