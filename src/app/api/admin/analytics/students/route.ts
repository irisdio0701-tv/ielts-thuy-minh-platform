import { NextResponse } from "next/server";
import { ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getAdminDashboardData } from "@/modules/dashboard/managementData";

export async function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const data = await getAdminDashboardData();
  return NextResponse.json(ok({ totalStudents: data.total_students, activeStudents: data.active_students, source: "database_user_summary", empty_state: data.total_students === 0 ? "No persisted student records are available yet." : "Persisted student records are available." }));
}
