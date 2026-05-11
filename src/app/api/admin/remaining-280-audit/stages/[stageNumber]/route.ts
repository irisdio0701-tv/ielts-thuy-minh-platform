import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getPersistedRemaining280Stage } from "@/modules/remaining-audit/remainingAuditDb";

export async function GET(_: Request, { params }: { params: { stageNumber: string } }) {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const stage = await getPersistedRemaining280Stage(Number(params.stageNumber));
  return stage ? NextResponse.json(stage) : NextResponse.json({ error: "Stage audit not found" }, { status: 404 });
}
