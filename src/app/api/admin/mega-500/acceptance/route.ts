import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getPersistedMega500Gates, getPersistedMega500Summary } from "@/modules/mega-500/mega500Db";
export async function GET() { const auth = requireAnyRole(["admin", "super_admin"]); if (!auth.ok) return auth.response; const [gates, summary] = await Promise.all([getPersistedMega500Gates(), getPersistedMega500Summary()]); return NextResponse.json({ gates, rules: summary.ruleList }); }
