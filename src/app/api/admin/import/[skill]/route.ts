import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { importRowsAsDraft, parseImportRequest } from "@/modules/cms/importDb";
import type { ImportSkill } from "@/modules/cms/importSystem";

const allowed: ImportSkill[] = ["reading", "listening", "writing", "speaking", "vocab"];

export async function POST(request: Request, { params }: { params: { skill: string } }) {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  if (!allowed.includes(params.skill as ImportSkill)) {
    return NextResponse.json(fail("INVALID_SKILL", "Unsupported IELTS skill."), { status: 400 });
  }

  const payload = await parseImportRequest(request).catch((error) => {
    const message = error instanceof Error ? error.message : "Import payload could not be parsed.";
    return { error: message };
  });
  if ("error" in payload) return NextResponse.json(fail("INVALID_IMPORT_PAYLOAD", payload.error), { status: 400 });
  if (payload.rows.length === 0) return NextResponse.json(fail("EMPTY_IMPORT", "No rows were found to import."), { status: 400 });
  if (payload.rows.length > 2000) {
    return NextResponse.json(fail("IMPORT_TOO_LARGE", "Draft import is limited to 2,000 rows per request."), { status: 413 });
  }

  const result = await importRowsAsDraft({ ...payload, skill: params.skill as ImportSkill }, auth.userId).catch((error) => {
    const message = error instanceof Error ? error.message : "Draft import could not be stored.";
    return { error: message };
  });
  if ("error" in result) return NextResponse.json(fail("IMPORT_STORE_UNAVAILABLE", result.error), { status: 503 });

  return NextResponse.json(
    ok({
      source: "database_draft_import",
      publish_status: "draft_only",
      review_requirement: "Imported questions require teacher/admin review and publish-gate approval before students can see them.",
      ...result,
    }),
  );
}
