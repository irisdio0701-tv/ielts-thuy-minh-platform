import { NextResponse } from "next/server";
import { ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getStudentDashboardData } from "@/modules/dashboard/managementData";

export async function GET() {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const data = await getStudentDashboardData();
  return NextResponse.json(ok(data));
}
