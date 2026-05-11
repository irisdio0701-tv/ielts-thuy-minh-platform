import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { createContentQaReport, getContentQaFlags, getContentQaReviews } from "@/modules/ops/productionOpsDb";

export async function GET() {
  const auth = requireAnyRole(["teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const [flags, reviews] = await Promise.all([getContentQaFlags(), getContentQaReviews()]);
  return NextResponse.json(
    ok({
      reports: flags,
      reviews,
      source: "production_content_qa_store",
      empty_state: flags.length === 0 && reviews.length === 0 ? "No persisted content QA reports are available yet." : null,
    }),
  );
}

export async function POST(request: Request) {
  const auth = requireAnyRole(["teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const contentId = typeof body.contentId === "string" ? body.contentId.trim() : "";
  if (!title || !contentId) {
    return NextResponse.json(fail("INVALID_CONTENT_REPORT", "Content QA reports require title and contentId."), {
      status: 400,
    });
  }

  const report = await createContentQaReport({
    title,
    contentId,
    skill: typeof body.skill === "string" ? body.skill : "unknown",
    priority: typeof body.priority === "string" ? body.priority : "medium",
    notes: typeof body.notes === "string" ? body.notes : undefined,
    actorId: auth.userId,
  });

  if (!report) {
    return NextResponse.json(
      fail("CONTENT_REPORT_STORE_NOT_MIGRATED", "Content QA report storage is not migrated yet. Run Prisma migrations before saving reports."),
      { status: 503 },
    );
  }

  return NextResponse.json(ok({ report, source: "production_content_qa_store" }), { status: 201 });
}
