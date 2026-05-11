import { NextRequest, NextResponse } from "next/server";
import { assertAIRequestAllowed } from "@/lib/ai/rateLimit";
import { OpenAITranscriptionProvider } from "@/lib/ai/audio/openaiTranscriptionProvider";
import { logAIUsage } from "@/lib/ai/usage/aiUsageLogger";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { aiErrorResponse, jsonBody, requestIp } from "../../_utils";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  try {
    const body = await jsonBody<{ audioBase64?: string; filename?: string; mimeType?: string }>(request);
    if (!body.audioBase64) return NextResponse.json({ ok: false, error: { code: "missing_audio", message: "audioBase64 is required." } }, { status: 400 });
    const audioBuffer = Buffer.from(body.audioBase64, "base64");
    assertAIRequestAllowed({ userId: auth.userId, ip: requestIp(request), audioBytes: audioBuffer.length });
    const provider = new OpenAITranscriptionProvider();
    const result = await provider.transcribeStudentAudio({ userId: auth.userId, audioBuffer, filename: body.filename, mimeType: body.mimeType });
    await logAIUsage({ userId: auth.userId, feature: "speech_to_text", model: result.model, status: "success" });
    return NextResponse.json({ ok: true, transcript: result.transcript, model: result.model });
  } catch (error) {
    await logAIUsage({ userId: auth.userId, feature: "speech_to_text", model: process.env.OPENAI_TRANSCRIBE_MODEL || "gpt-4o-transcribe", status: "error", errorMessage: error instanceof Error ? error.message : String(error) });
    return aiErrorResponse(error);
  }
}
