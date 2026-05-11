import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { ok } from "@/lib/apiResponse";
import { getAdminDashboardData } from "@/modules/dashboard/managementData";

export async function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const platform = await getAdminDashboardData();
  return NextResponse.json(ok({ platform, reports: [], source: "database_dashboard_summary" }));
}
