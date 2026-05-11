import { NextResponse } from "next/server";
import { ok } from "@/lib/apiResponse";

export function GET() {
  return NextResponse.json(
    ok({
      service: "worker",
      status: "needs_worker_queue",
      message: "Background workers are not attached yet. Configure a production queue before running large imports, audio processing, exports, analytics snapshots, webhook retries, or email notifications.",
      recommendedJobs: [
        "large_imports",
        "audio_processing",
        "report_exports",
        "analytics_snapshots",
        "webhook_retries",
        "email_notifications",
      ],
      timestamp: new Date().toISOString(),
    }),
    { status: 503 },
  );
}
