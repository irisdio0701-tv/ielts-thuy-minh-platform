import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getPersistedMega500Domain } from "@/modules/mega-500/mega500Db";
export async function GET(_: Request, { params }: { params: { domainIndex: string } }) { const auth = requireAnyRole(["admin", "super_admin"]); if (!auth.ok) return auth.response; const domain = await getPersistedMega500Domain(Number(params.domainIndex)); return domain ? NextResponse.json(domain) : NextResponse.json({ error: "Domain not found" }, { status: 404 }); }
