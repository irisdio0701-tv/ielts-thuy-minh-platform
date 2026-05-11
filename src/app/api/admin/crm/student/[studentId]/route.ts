import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { ok } from "@/lib/apiResponse";
import { getStudentCrmOverview } from "@/modules/ops/productionOpsDb";

export async function GET(_request: Request, { params }: { params: { studentId: string } }) {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const overview = await getStudentCrmOverview(params.studentId);
  return NextResponse.json(ok({
    studentId: params.studentId,
    timeline: overview.timeline,
    supportTickets: overview.supportTickets,
    privacy: "role_scoped",
    empty_state: overview.timeline.length === 0 && overview.supportTickets.length === 0 ? "No persisted CRM timeline or support tickets are available for this student yet." : null,
  }));
}
