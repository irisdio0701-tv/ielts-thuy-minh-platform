import { NextResponse } from "next/server";
import { ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getTeacherReviewTasks } from "@/modules/review/teacherReviewDb";

export async function GET() {
  const auth = requireAnyRole(["teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  return NextResponse.json(ok(await getTeacherReviewTasks()));
}
