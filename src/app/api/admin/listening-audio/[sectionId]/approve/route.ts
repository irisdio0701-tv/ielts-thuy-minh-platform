import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { approveListeningAudio } from "@/modules/listening/listeningAudioQa";

export async function POST(_request: Request, { params }: { params: { sectionId: string } }) {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const result = await approveListeningAudio({ sectionId: params.sectionId, actorId: auth.userId });
  if (!result.ok) return NextResponse.json(fail(result.code, result.message), { status: result.code === "SECTION_NOT_FOUND" ? 404 : 400 });
  return NextResponse.json(ok(result.data));
}
