import { NextResponse } from "next/server";
import { ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getPerformanceMetrics, recordPerformanceMetric } from "@/modules/platform/operationalFeedsDb";

export async function GET() {
  const metrics = await getPerformanceMetrics();
  return NextResponse.json(
    ok({
      metrics,
      source: "production_monitoring_sink",
      empty_state: metrics.length ? null : "No real user monitoring metrics have been persisted yet.",
      goals: {
        initialLoad: "fast",
        privateCache: false,
        lighthouseTargets: { accessibility: 90, performance: 85, bestPractices: 90, seo: 85 },
      },
    }),
  );
}

export async function POST(request: Request) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => ({}));
  const metricName = typeof body.name === "string" ? body.name.trim() : "";
  const route = typeof body.route === "string" && body.route.trim() ? body.route.trim() : "unknown";
  const metricValue = typeof body.value === "number" ? body.value : Number(body.value);

  if (!metricName) {
    return NextResponse.json({ ok: false, error: "INVALID_METRIC", message: "Metric name is required." }, { status: 400 });
  }
  if (!Number.isFinite(metricValue)) {
    return NextResponse.json({ ok: false, error: "INVALID_METRIC_VALUE", message: "Metric value must be numeric." }, { status: 400 });
  }

  const result = await recordPerformanceMetric({
    route,
    metricKey: metricName,
    metricValue,
    deviceType: typeof body.deviceType === "string" ? body.deviceType : null,
    metadata: { userId: auth.userId, source: "api/performance/metrics" },
  });

  return NextResponse.json(
    ok({
      accepted: true,
      ...result,
      metricName,
      route,
    }),
    { status: result.persisted ? 201 : 202 },
  );
}
