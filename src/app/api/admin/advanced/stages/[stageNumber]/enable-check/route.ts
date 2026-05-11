import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { ok } from "@/lib/apiResponse";
import { canEnablePersistedAdvancedStage } from "@/modules/advanced/advancedExpansionDb";
export async function GET(_request: Request, { params }: { params: { stageNumber: string } }) { const auth = requireAnyRole(["admin", "super_admin"]); if (!auth.ok) return auth.response; return NextResponse.json(ok({ stageNumber: Number(params.stageNumber), ...(await canEnablePersistedAdvancedStage(Number(params.stageNumber))) })); }
