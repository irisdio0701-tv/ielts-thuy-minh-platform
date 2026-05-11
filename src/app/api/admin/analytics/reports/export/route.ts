import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import {
  createPersistedAnalyticsReportExport,
  getPersistedAnalyticsReportExports,
} from "@/modules/analytics/analyticsDb";

export async function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const exports = await getPersistedAnalyticsReportExports();
  return NextResponse.json(
    ok({
      source: "analytics_report_export_store",
      exports,
      empty_state: exports.length === 0 ? "No persisted report export jobs are available yet." : null,
    }),
  );
}

export async function POST(request: Request) {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => ({}));
  const exportJob = await createPersistedAnalyticsReportExport({
    reportType: typeof body.reportType === "string" ? body.reportType : "admin_analytics_report",
    scope: typeof body.scope === "string" ? body.scope : "admin",
    scopeId: typeof body.scopeId === "string" ? body.scopeId : null,
    format: typeof body.format === "string" ? body.format : "json",
    filters: body && typeof body === "object" && !Array.isArray(body) ? body : {},
    createdBy: auth.userId,
  });

  if (!exportJob) {
    return NextResponse.json(
      fail("REPORT_EXPORT_TABLE_MISSING", "AnalyticsReportExport has not been migrated yet. Run Prisma migrations first."),
      { status: 503 },
    );
  }

  return NextResponse.json(
    ok({
      source: "analytics_report_export_store",
      export: exportJob,
      status: "queued_pending_secure_worker",
      fileAvailable: false,
    }),
    { status: 202 },
  );
}
