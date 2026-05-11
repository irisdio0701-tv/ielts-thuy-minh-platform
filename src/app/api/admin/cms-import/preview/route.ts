import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { createImportPreviewBatch, listImportBatches, parseImportRequest } from "@/modules/cms/importDb";

export async function GET() {
  const auth = requireAnyRole(["teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const batches = await listImportBatches();
  return NextResponse.json(
    ok({
      source: "database_import_batches",
      total: batches.length,
      batches,
      empty_state: batches.length === 0 ? "No import batches have been uploaded yet." : "Import batches are persisted.",
    }),
  );
}

export async function POST(request: Request) {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const payload = await parseImportRequest(request).catch((error) => {
    const message = error instanceof Error ? error.message : "Import preview could not be parsed.";
    return { error: message };
  });

  if ("error" in payload) {
    return NextResponse.json(fail("INVALID_IMPORT_PREVIEW_PAYLOAD", payload.error), { status: 400 });
  }

  if (payload.rows.length > 2000) {
    return NextResponse.json(fail("IMPORT_PREVIEW_TOO_LARGE", "Preview is limited to 2,000 rows per request."), { status: 413 });
  }
  if (payload.rows.length === 0) {
    return NextResponse.json(fail("EMPTY_IMPORT_PREVIEW", "No import rows were found in the uploaded file or pasted content."), { status: 400 });
  }

  const result = await createImportPreviewBatch(payload, auth.userId).catch((error) => {
    const message = error instanceof Error ? error.message : "Import preview could not be stored.";
    return { error: message };
  });
  if ("error" in result) return NextResponse.json(fail("IMPORT_PREVIEW_STORE_UNAVAILABLE", result.error), { status: 503 });
  return NextResponse.json(ok({ ...result.preview, batch: result.batch }));
}
