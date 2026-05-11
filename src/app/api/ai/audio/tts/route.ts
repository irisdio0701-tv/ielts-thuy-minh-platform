import { NextRequest, NextResponse } from "next/server";
import { assertAIRequestAllowed } from "@/lib/ai/rateLimit";
import { OpenAITtsProvider } from "@/lib/ai/audio/openaiTtsProvider";
import { logAIUsage } from "@/lib/ai/usage/aiUsageLogger";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { aiErrorResponse, jsonBody, requestIp } from "../../_utils";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const auth = requireAnyRole(["teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  try {
    const body = await jsonBody<{ text?: string; voice?: string; format?: "mp3" | "wav" | "opus" | "aac" | "flac" }>(request);
    const text = String(body.text || "").trim();
    if (!text) return NextResponse.json({ ok: false, error: { code: "missing_tts_text", message: "text is required." } }, { status: 400 });
    assertAIRequestAllowed({ userId: auth.userId, ip: requestIp(request), inputChars: text.length });
    const provider = new OpenAITtsProvider();
    const result = await provider.renderListeningAudio({ userId: auth.userId, text, voice: body.voice, format: body.format || "mp3" });
    await logAIUsage({ userId: auth.userId, feature: "tts_listening_audio", model: result.model, status: "success" });
    return NextResponse.json({ ok: true, audioBase64: result.audioBuffer.toString("base64"), metadata: { model: result.model, voice: result.voice, mimeType: result.mimeType, format: result.format, sizeBytes: result.sizeBytes, checksum: result.checksum } });
  } catch (error) {
    await logAIUsage({ userId: auth.userId, feature: "tts_listening_audio", model: process.env.OPENAI_TTS_MODEL || "gpt-4o-mini-tts", status: "error", errorMessage: error instanceof Error ? error.message : String(error) });
    return aiErrorResponse(error);
  }
}
