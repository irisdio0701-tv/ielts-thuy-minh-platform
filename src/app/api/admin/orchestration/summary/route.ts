import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { ok } from "@/lib/apiResponse";
import { getOrchestrationProductionSummary } from "@/modules/ops/productionOpsDb";
export async function GET() { const auth = requireAnyRole(["admin", "super_admin"]); if (!auth.ok) return auth.response; return NextResponse.json(ok(await getOrchestrationProductionSummary())); }
