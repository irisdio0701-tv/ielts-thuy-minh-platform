import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { promises as fs } from "fs";
import { CODEX_PROMPT_JSONL_PATH, getCodexPromptByNumber } from "@/modules/codexPrompts/promptLibraryData";
export async function GET(_: Request, { params }: { params: { number: string } }) { const auth = requireAnyRole(["admin", "super_admin"]); if (!auth.ok) return auth.response;
  const number = Number(params.number);
  const metadata = getCodexPromptByNumber(number);
  if (!metadata) return NextResponse.json({ error: "Prompt not found" }, { status: 404 });
  const text = await fs.readFile(CODEX_PROMPT_JSONL_PATH, "utf8");
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const record = JSON.parse(line);
    if (record.number === number) return NextResponse.json({ metadata, prompt: record });
  }
  return NextResponse.json({ metadata, error: "Prompt metadata found but full prompt line missing" }, { status: 404 });
}

