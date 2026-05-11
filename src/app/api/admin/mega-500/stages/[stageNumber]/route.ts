import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getPersistedMega500Stage } from "@/modules/mega-500/mega500Db";
export async function GET(_: Request, { params }: { params: { stageNumber: string } }) { const auth = requireAnyRole(["admin", "super_admin"]); if (!auth.ok) return auth.response; const stage = await getPersistedMega500Stage(Number(params.stageNumber)); return stage ? NextResponse.json(stage) : NextResponse.json({ error: "Stage not found" }, { status: 404 }); }
