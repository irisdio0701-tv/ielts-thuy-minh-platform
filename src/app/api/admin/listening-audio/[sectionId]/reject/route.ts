import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { rejectListeningAudio } from "@/modules/listening/listeningAudioQa";

export async function POST(request: Request, { params }: { params: { sectionId: string } }) {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const body = await request.json().catch(() => ({})) as { reason?: string };
  const result = await rejectListeningAudio({ sectionId: params.sectionId, actorId: auth.userId, reason: body.reason });
  if (!result.ok) return NextResponse.json(fail(result.code, result.message), { status: result.code === "SECTION_NOT_FOUND" ? 404 : 400 });
  return NextResponse.json(ok(result.data));
}
