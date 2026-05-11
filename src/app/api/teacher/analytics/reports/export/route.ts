import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import {
  createPersistedAnalyticsReportExport,
  getPersistedAnalyticsReportExportsForScope,
} from "@/modules/analytics/analyticsDb";

export async function GET() {
  const auth = requireAnyRole(["teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const reports = await getPersistedAnalyticsReportExportsForScope({ scope: "teacher", scopeId: auth.userId });
  return NextResponse.json(
    ok({
      source: "analytics_report_export_store",
      teacherId: auth.userId,
      reports,
      emptyState: reports.length === 0 ? "No persisted teacher report exports are available yet." : null,
    }),
  );
}

export async function POST(request: Request) {
  const auth = requireAnyRole(["teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => ({}));
  const exportJob = await createPersistedAnalyticsReportExport({
    reportType: "teacher_analytics_report",
    scope: "teacher",
    scopeId: auth.userId,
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
