import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { generateListeningAudioForSection } from "@/modules/listening/listeningAudioQa";

export async function POST(request: Request, { params }: { params: { sectionId: string } }) {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const body = await request.json().catch(() => ({})) as { voice?: string };
  const result = await generateListeningAudioForSection({ sectionId: params.sectionId, actorId: auth.userId, voice: body.voice });
  if (!result.ok) {
    const status = result.code === "TTS_NOT_CONFIGURED" ? 503 : result.code === "SECTION_NOT_FOUND" ? 404 : 400;
    return NextResponse.json(fail(result.code, result.message), { status });
  }
  return NextResponse.json(ok(result.data));
}
