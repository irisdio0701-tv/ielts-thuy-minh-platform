import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { codexPromptDomains } from "@/modules/codexPrompts/promptLibraryData";
export async function GET() { const auth = requireAnyRole(["admin", "super_admin"]); if (!auth.ok) return auth.response; return NextResponse.json({ count: codexPromptDomains.length, domains: codexPromptDomains.map(({ domain, count, word_count }) => ({ domain, count, word_count })) }); }

