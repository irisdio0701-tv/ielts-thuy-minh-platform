import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getContentForWorkflow, persistContentStatus } from "@/modules/review/contentDbWorkflow";

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const item = await getContentForWorkflow(params.id);
  if (!item) return NextResponse.json(fail("CONTENT_NOT_FOUND", "Content item not found."), { status: 404 });

  const body = await request.json().catch(() => ({}));
  const note =
    typeof body.note === "string" && body.note.trim()
      ? body.note.trim()
      : "Archived by an authorised administrator.";

  const result = await persistContentStatus({ id: params.id, nextStatus: "archived", actorId: auth.userId, note });
  return result
    ? NextResponse.json(ok(result))
    : NextResponse.json(fail("CONTENT_NOT_FOUND", "Content item not found."), { status: 404 });
}
