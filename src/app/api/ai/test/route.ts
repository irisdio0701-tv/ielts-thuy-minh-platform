import { NextRequest, NextResponse } from "next/server";
import { OpenAIProvider } from "@/lib/ai/openaiProvider";
import { assertAIRequestAllowed } from "@/lib/ai/rateLimit";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { aiErrorResponse, jsonBody, requestIp } from "../_utils";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  try {
    const body = await jsonBody<{ prompt?: string }>(request);
    const prompt = body.prompt || "Return JSON confirming that the OpenAI provider is reachable.";
    assertAIRequestAllowed({ userId: auth.userId, ip: requestIp(request), inputChars: prompt.length });
    const provider = new OpenAIProvider();
    const result = await provider.generateStructuredJson<{ status: string; message: string }>({
      userId: auth.userId,
      feature: "provider_test",
      schemaName: "ProviderTestResult",
      prompt,
      maxOutputTokens: 300,
    });
    return NextResponse.json({ ok: true, provider: result.provider, model: result.model, latencyMs: result.latencyMs, result: result.data });
  } catch (error) {
    return aiErrorResponse(error);
  }
}
