import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { ok } from "@/lib/apiResponse";
import { getAcademyOperationsSummary } from "@/modules/academy/academyDb";

export async function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const summary = await getAcademyOperationsSummary();
  return NextResponse.json(ok(summary));
}
