import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { readAutoQaBatchApprovalReport } from "@/modules/content/contentBatchApproval";

export async function GET() {
  const auth = requireAnyRole(["teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  return NextResponse.json(readAutoQaBatchApprovalReport());
}
