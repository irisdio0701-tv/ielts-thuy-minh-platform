import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { ok } from "@/lib/apiResponse";
import { getTeacherDashboardData } from "@/modules/dashboard/managementData";

export async function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const data = await getTeacherDashboardData();
  return NextResponse.json(ok({ teachers: data, source: "database_teacher_workflow_summary" }));
}
