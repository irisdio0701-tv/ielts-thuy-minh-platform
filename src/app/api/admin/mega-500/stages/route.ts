import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getPersistedMega500Stages } from "@/modules/mega-500/mega500Db";
export async function GET() { const auth = requireAnyRole(["admin", "super_admin"]); if (!auth.ok) return auth.response; const stages = await getPersistedMega500Stages(500); return NextResponse.json({ count: stages.length, stages }); }
