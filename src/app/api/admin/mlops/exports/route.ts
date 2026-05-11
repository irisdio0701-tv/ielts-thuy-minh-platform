import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { createMlopsExportRequest } from "@/modules/mlops/mlopsDb";

export async function POST(request: Request) {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => ({}));
  const exportRequest = await createMlopsExportRequest({
    name: typeof body.name === "string" ? body.name : undefined,
    source: typeof body.source === "string" ? body.source : undefined,
    labelType: typeof body.labelType === "string" ? body.labelType : undefined,
    filters: body && typeof body === "object" && !Array.isArray(body) ? body : {},
    createdBy: auth.userId,
  });

  if (!exportRequest) {
    return NextResponse.json(
      fail("MLOPS_EXPORT_TABLE_MISSING", "MlopsDatasetRegistry has not been migrated yet. Run Prisma migrations first."),
      { status: 503 },
    );
  }

  return NextResponse.json(
    ok({
      source: "mlops_dataset_registry",
      export: exportRequest,
      status: "queued_pending_anonymisation_worker",
      fileAvailable: false,
    }),
    { status: 202 },
  );
}
