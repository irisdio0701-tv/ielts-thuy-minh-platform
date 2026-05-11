import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getPersistedMega500Domains } from "@/modules/mega-500/mega500Db";
export async function GET() { const auth = requireAnyRole(["admin", "super_admin"]); if (!auth.ok) return auth.response; const domains = await getPersistedMega500Domains(); return NextResponse.json({ count: domains.length, domains }); }
