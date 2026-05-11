import { NextResponse } from "next/server";
import { ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getLearningLabActivities } from "@/modules/platform/operationalFeedsDb";

export async function GET() {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const items = await getLearningLabActivities();
  return NextResponse.json(ok({
    source: "production_database",
    items,
    total: items.length,
    message: items.length ? "Learning lab activities loaded from persisted records." : "No learning lab activity records are stored yet.",
  }));
}
