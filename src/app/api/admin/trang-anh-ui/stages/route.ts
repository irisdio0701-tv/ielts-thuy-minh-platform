import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { designQaChecklist, designTokens, TRANG_ANH_BRAND, uiuxStages, visualAssetPrompts } from "@/modules/stages51to100/uiuxData";

export async function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  return NextResponse.json({
    brand: TRANG_ANH_BRAND,
    stages: uiuxStages,
    designTokens,
    visualAssetPrompts,
    designQaChecklist,
    generatedAt: new Date().toISOString()
  });
}
