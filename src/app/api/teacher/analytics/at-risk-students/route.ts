import { NextResponse } from "next/server";
import { ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getTeacherAnalyticsReport } from "@/modules/analytics/teacherAnalyticsDb";

export async function GET() {
  const auth = requireAnyRole(["teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const report = await getTeacherAnalyticsReport(auth.userId, auth.role, "at-risk-students");
  return NextResponse.json(ok(report));
}
