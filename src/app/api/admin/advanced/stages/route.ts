import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { ok } from "@/lib/apiResponse";
import { getPersistedAdvancedFeatureFlags, getPersistedAdvancedStageCounts, getPersistedAdvancedStages } from "@/modules/advanced/advancedExpansionDb";
export async function GET() { const auth = requireAnyRole(["admin", "super_admin"]); if (!auth.ok) return auth.response; const [counts, stages, featureFlags] = await Promise.all([getPersistedAdvancedStageCounts(), getPersistedAdvancedStages(), getPersistedAdvancedFeatureFlags()]); return NextResponse.json(ok({ counts, stages, featureFlags })); }
