import { NextResponse } from "next/server";
import { ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getAiTeacherOperationalReadiness } from "@/modules/ops/productionOpsDb";

export async function GET() {
  const auth = requireAnyRole(["teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const { readiness } = await getAiTeacherOperationalReadiness();
  return NextResponse.json(
    ok({
      enabled: readiness.chatBuilt,
      reason: readiness.chatBuilt ? "AI Teacher is enabled by production configuration." : "AI Teacher readiness only. Production tutor chat is disabled until explicitly enabled.",
      allowedContext: readiness.allowedContext,
      blockedContext: readiness.blockedContext,
      referenceContext: {
        targetBand: null,
        currentEstimatedBands: {},
        weaknessTags: [],
        billingPrivateDataIncluded: false,
        otherStudentDataIncluded: false,
      },
      source: readiness.source,
      empty_state: readiness.empty_state,
    }),
  );
}
