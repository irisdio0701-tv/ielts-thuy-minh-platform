import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import {
  publishGoogleIeltsListeningAudio,
  renderGoogleIeltsListeningAudio,
  type RenderGoogleIeltsListeningInput,
} from "@/modules/listening/googleIeltsTtsRenderer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RequestBody = Partial<RenderGoogleIeltsListeningInput> & {
  action?: "render" | "publish";
  audioId?: string;
};

function normalizeSection(value: unknown) {
  const numeric = Number(value);
  return numeric === 1 || numeric === 2 || numeric === 3 || numeric === 4 ? numeric : null;
}

export async function POST(request: Request) {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => ({})) as RequestBody;
  if (body.action === "publish") {
    if (!body.audioId) {
      return NextResponse.json(fail("AUDIO_ID_REQUIRED", "audioId is required to publish rendered audio."), { status: 400 });
    }
    const result = await publishGoogleIeltsListeningAudio({ audioId: body.audioId }, auth.userId);
    if (!result.ok) return NextResponse.json(fail(result.code, result.message), { status: 400 });
    return NextResponse.json({ success: true, ok: true, data: result.data, ...result.data, error: null });
  }

  const section = normalizeSection(body.section);
  if (!section) {
    return NextResponse.json(fail("INVALID_SECTION", "section must be 1, 2, 3, or 4."), { status: 400 });
  }

  const result = await renderGoogleIeltsListeningAudio({
    section,
    title: String(body.title ?? ""),
    visibleTranscript: typeof body.visibleTranscript === "string" ? body.visibleTranscript : undefined,
    scriptText: String(body.scriptText ?? ""),
    speakerTurns: Array.isArray(body.speakerTurns) ? body.speakerTurns : undefined,
    settings: body.settings && typeof body.settings === "object" ? body.settings : undefined,
    voiceSettings: body.voiceSettings && typeof body.voiceSettings === "object" ? body.voiceSettings : {},
    speakingRate: typeof body.speakingRate === "number" ? body.speakingRate : undefined,
    pitch: typeof body.pitch === "number" ? body.pitch : undefined,
    pauseSettings: body.pauseSettings && typeof body.pauseSettings === "object" ? body.pauseSettings : undefined,
    confirmBulk: Boolean(body.confirmBulk),
    forceRerender: Boolean(body.forceRerender),
  }, auth.userId);

  if (!result.ok) {
    const status = result.code === "CONFIRM_COST_REQUIRED" || result.code === "DUPLICATE_RENDER_BLOCKED" ? 409 : 400;
    return NextResponse.json(fail(result.code, result.message), { status });
  }
  return NextResponse.json({ success: true, ok: true, data: result.data, ...result.data, error: null });
}
