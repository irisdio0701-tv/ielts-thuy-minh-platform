import { NextResponse } from "next/server";
import { ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getStudentVisibleReviewItems } from "@/modules/analytics/analyticsDb";

export async function GET() {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const items = await getStudentVisibleReviewItems(auth.userId);
  return NextResponse.json(
    ok({
      source: "visible_teacher_review_store",
      items,
      empty_state: items.length === 0 ? "No released teacher review records are available for the current user yet." : null,
    }),
  );
}
