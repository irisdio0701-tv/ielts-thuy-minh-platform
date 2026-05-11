import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getContentForWorkflow, persistContentStatus } from "@/modules/review/contentDbWorkflow";

export async function PATCH(_request: Request, { params }: { params: { id: string } }) {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const item = await getContentForWorkflow(params.id);
  if (!item) return NextResponse.json(fail("CONTENT_NOT_FOUND", "Content item not found."), { status: 404 });

  const result = await persistContentStatus({
    id: params.id,
    nextStatus: "approved",
    actorId: auth.userId,
    note: "Unpublished back to approved.",
  });

  return result
    ? NextResponse.json(ok(result))
    : NextResponse.json(fail("CONTENT_NOT_FOUND", "Content item not found."), { status: 404 });
}
