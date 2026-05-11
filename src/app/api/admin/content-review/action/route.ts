import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { runContentReviewAction } from "@/modules/content/contentReviewActions";

export async function POST(request: Request) {
  const auth = requireAnyRole(["teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const record = await request.json();
  const result = runContentReviewAction(record, { userId: auth.userId, role: auth.role });
  if (!result.ok) {
    return NextResponse.json(result, { status: result.status });
  }
  return NextResponse.json({ ...result, checked_at: new Date().toISOString() });
}
