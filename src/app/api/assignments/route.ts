import { NextResponse } from "next/server";
import { ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getAcademyOperationsSummary } from "@/modules/academy/academyDb";

export async function GET() {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const summary = await getAcademyOperationsSummary();
  const items = summary.assignments.filter((assignment) => {
    if (auth.role === "admin" || auth.role === "super_admin") return true;
    if (auth.role === "teacher") return assignment.assignedById === auth.userId;
    return assignment.studentId === auth.userId;
  });
  return NextResponse.json(ok({
    source: "production_database",
    items,
    total: items.length,
    message: items.length ? "Assignment records loaded from the academy database." : "No assignment records are currently assigned to this account.",
  }));
}
