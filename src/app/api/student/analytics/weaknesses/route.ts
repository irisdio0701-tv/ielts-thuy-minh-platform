import { NextResponse } from "next/server";
import { ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getStudentAnalyticsReport } from "@/modules/analytics/studentAnalyticsDb";

export async function GET() {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const report = await getStudentAnalyticsReport(auth.userId, "weaknesses");
  return NextResponse.json(ok(report));
}
