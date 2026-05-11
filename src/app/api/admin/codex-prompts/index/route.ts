import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { codexPromptIndex } from "@/modules/codexPrompts/promptLibraryData";
export async function GET() { const auth = requireAnyRole(["admin", "super_admin"]); if (!auth.ok) return auth.response; return NextResponse.json({ count: codexPromptIndex.length, prompts: codexPromptIndex }); }

