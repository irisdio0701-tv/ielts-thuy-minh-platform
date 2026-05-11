import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getPersistedMega500Summary, getPersistedNextMega500Domain } from "@/modules/mega-500/mega500Db";
export async function GET() { const auth = requireAnyRole(["admin", "super_admin"]); if (!auth.ok) return auth.response; const [summary, domain] = await Promise.all([getPersistedMega500Summary(), getPersistedNextMega500Domain()]); return NextResponse.json({ policy: summary.policy, domain }); }
