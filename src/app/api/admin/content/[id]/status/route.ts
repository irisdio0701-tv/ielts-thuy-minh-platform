import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getContentForWorkflow, persistContentStatus } from "@/modules/review/contentDbWorkflow";
import { contentStatuses } from "@/modules/shared/contentLifecycle";
import type { ContentStatus } from "@/modules/shared/types";

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const auth = requireAnyRole(["teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => ({}));
  const status = (body.status ?? "needs_revision") as ContentStatus;
  if (!contentStatuses.includes(status)) {
    return NextResponse.json(fail("INVALID_CONTENT_STATUS", "The requested content status is not supported."), {
      status: 400,
    });
  }

  const item = await getContentForWorkflow(params.id);
  if (!item) return NextResponse.json(fail("CONTENT_NOT_FOUND", "Content item not found."), { status: 404 });

  if (status === "published") {
    return NextResponse.json(
      fail("USE_PUBLISH_GATE", "Use the publish endpoint so strict production requirements can be checked."),
      { status: 409 },
    );
  }

  if (status === "approved" && !["admin", "super_admin"].includes(auth.role)) {
    return NextResponse.json(fail("ADMIN_APPROVAL_REQUIRED", "Only admin users can approve content."), { status: 403 });
  }

  const note = typeof body.note === "string" && body.note.trim() ? body.note.trim() : `Status changed to ${status}.`;
  const result = await persistContentStatus({ id: params.id, nextStatus: status, actorId: auth.userId, note });
  return result
    ? NextResponse.json(ok(result))
    : NextResponse.json(fail("CONTENT_NOT_FOUND", "Content item not found."), { status: 404 });
}
