import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getContentForWorkflow, persistContentStatus } from "@/modules/review/contentDbWorkflow";
import { evaluateContentPublishGate } from "@/modules/review/publishGate";

export async function PATCH(_request: Request, { params }: { params: { id: string } }) {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const item = await getContentForWorkflow(params.id);
  if (!item) return NextResponse.json(fail("CONTENT_NOT_FOUND", "Content item not found."), { status: 404 });

  const gate = evaluateContentPublishGate(item);
  if (!gate.canPublish) {
    return NextResponse.json(
      fail("PUBLISH_GATE_BLOCKED", `Cannot publish. ${gate.blockers.length} requirement(s) are still blocking.`),
      { status: 409 },
    );
  }

  const result = await persistContentStatus({
    id: params.id,
    nextStatus: "published",
    actorId: auth.userId,
    note: "Published after strict production gate review.",
  });

  return result
    ? NextResponse.json(ok({ ...result, gate }))
    : NextResponse.json(fail("CONTENT_NOT_FOUND", "Content item not found."), { status: 404 });
}
