import { NextRequest, NextResponse } from "next/server";
import { toSafeAIError } from "@/lib/ai/errors";

export function requestIp(request: NextRequest) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
}

export async function jsonBody<T extends Record<string, unknown>>(request: NextRequest): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    return {} as T;
  }
}

export function aiErrorResponse(error: unknown) {
  const safe = toSafeAIError(error);
  const status = safe.code === "openai_configuration_error" ? 503 : safe.code === "ai_rate_limit_exceeded" ? 429 : safe.code === "ai_input_validation_error" ? 400 : 500;
  return NextResponse.json({ ok: false, error: safe }, { status });
}
