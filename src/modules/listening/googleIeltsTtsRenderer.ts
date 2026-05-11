import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import { prisma } from "@/lib/prisma";
import { mergeMp3Segments, type RenderedAudioSegment } from "@/lib/audio/audio-merge";
import { LocalIeltsAudioStorageAdapter } from "@/lib/audio/audio-storage";
import { validateMp3AudioFile } from "@/lib/audio/audio-validation";
import { synthesizeGoogleTtsMp3 } from "@/lib/audio/google-tts-client";
import { normalizeForTTS } from "@/lib/audio/pronunciation-normalizer";
import { buildSSMLFromSpeakerTurn } from "@/lib/audio/ssml-builder";
import {
  createSpeakerTurnsFromVisibleTranscript,
  resolveVoiceConfig,
  validateSpeakerTurns,
  visibleTranscriptFromTurns,
  type IeltsListeningSectionNumber,
  type SpeakerTurn,
} from "@/lib/audio/speaker-turns";
import { recordAuditEvent } from "@/modules/ops/auditEvent";

type ServiceResult<T> = { ok: true; data: T } | { ok: false; code: string; message: string; details?: unknown };

export type { IeltsListeningSectionNumber };

export type RenderGoogleIeltsListeningInput = {
  section: IeltsListeningSectionNumber;
  title: string;
  visibleTranscript?: string;
  scriptText?: string;
  speakerTurns?: SpeakerTurn[];
  settings?: {
    audioEncoding?: "MP3";
    defaultLanguageCode?: string;
    defaultSpeakingRate?: number;
    defaultPitch?: number;
  };
  voiceSettings?: Record<string, unknown>;
  speakingRate?: number;
  pitch?: number;
  pauseSettings?: Record<string, unknown>;
  confirmBulk?: boolean;
  forceRerender?: boolean;
};

const MAX_RENDER_CHARS_WITHOUT_CONFIRMATION = Number(process.env.GOOGLE_TTS_MAX_CHARS_PER_REQUEST || 4500);
const HARD_RENDER_CHAR_LIMIT = 50_000;
const PROJECT_ID = "project-c1189827-ee2b-4f76-bcc";

function safeJson(value: unknown) {
  try {
    return JSON.stringify(value ?? {});
  } catch {
    return JSON.stringify({ serializationError: true });
  }
}

function slug(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64) || "ielts-listening";
}

function nowStamp(date = new Date()) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

function charCountForTurns(turns: SpeakerTurn[]) {
  return turns.reduce((sum, turn) => sum + turn.text.length, 0);
}

function ttsPreviewFromTurns(turns: SpeakerTurn[]) {
  return turns.map((turn) => `${turn.speakerName}: ${normalizeForTTS(turn.text)}`).join("\n");
}

function validateInput(input: RenderGoogleIeltsListeningInput) {
  const title = input.title?.trim();
  const visibleTranscript = (input.visibleTranscript || input.scriptText || "").trim();
  const speakerTurns = input.speakerTurns?.length
    ? input.speakerTurns.map((turn, index) => ({
      ...turn,
      id: turn.id || `turn-${String(index + 1).padStart(3, "0")}`,
      speakerName: turn.speakerName?.trim(),
      speakerRole: turn.speakerRole?.trim() || "speaker",
      text: turn.text?.trim(),
      voiceKey: turn.voiceKey?.trim(),
      pauseAfterMs: typeof turn.pauseAfterMs === "number" ? turn.pauseAfterMs : undefined,
    }))
    : createSpeakerTurnsFromVisibleTranscript(visibleTranscript, input.section);
  const transcript = visibleTranscript || visibleTranscriptFromTurns(speakerTurns);
  const characterCount = transcript.length;
  const ttsCharacterCount = charCountForTurns(speakerTurns.map((turn) => ({ ...turn, text: normalizeForTTS(turn.text) })));
  const turnValidation = validateSpeakerTurns(input.section, speakerTurns);

  if (![1, 2, 3, 4].includes(input.section)) return { ok: false as const, code: "INVALID_SECTION", message: "section must be 1, 2, 3, or 4." };
  if (!title) return { ok: false as const, code: "MISSING_TITLE", message: "title is required." };
  if (!transcript) return { ok: false as const, code: "MISSING_VISIBLE_TRANSCRIPT", message: "visibleTranscript is required." };
  if (!turnValidation.ok) return { ok: false as const, code: "INVALID_SPEAKER_TURNS", message: turnValidation.errors.join(" ") };
  if (ttsCharacterCount > HARD_RENDER_CHAR_LIMIT) return { ok: false as const, code: "SCRIPT_TOO_LARGE", message: `TTS text has ${ttsCharacterCount} characters and exceeds ${HARD_RENDER_CHAR_LIMIT}.` };
  if (ttsCharacterCount > MAX_RENDER_CHARS_WITHOUT_CONFIRMATION && !input.confirmBulk) return { ok: false as const, code: "CONFIRM_COST_REQUIRED", message: `TTS text has ${ttsCharacterCount} characters. Admin confirmation is required before rendering.` };
  return { ok: true as const, title, visibleTranscript: transcript, speakerTurns, characterCount, ttsCharacterCount, speakerCount: turnValidation.speakerCount };
}

async function renderSegments(input: {
  renderId: string;
  speakerTurns: SpeakerTurn[];
  settings?: RenderGoogleIeltsListeningInput["settings"];
  defaultSpeakingRate?: number;
  defaultPitch?: number;
}) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), `ielts-audio-render-${input.renderId}-`));
  const segmentDir = path.join(tempDir, "segments");
  fs.mkdirSync(segmentDir, { recursive: true });
  const segments: RenderedAudioSegment[] = [];
  const ssmlSegments: Array<Record<string, unknown>> = [];
  try {
    for (let index = 0; index < input.speakerTurns.length; index += 1) {
      const turn = input.speakerTurns[index];
      const voice = resolveVoiceConfig(turn, {
        defaultLanguageCode: input.settings?.defaultLanguageCode,
        defaultSpeakingRate: input.defaultSpeakingRate ?? input.settings?.defaultSpeakingRate,
        defaultPitch: input.defaultPitch ?? input.settings?.defaultPitch,
      });
      const ssml = buildSSMLFromSpeakerTurn(turn, {
        speakingRate: voice.speakingRate,
        pitch: voice.pitch,
        pauseAfterMs: 0,
      });
      const audioBuffer = await synthesizeGoogleTtsMp3({ ssml, voice });
      if (!audioBuffer.length) throw new Error("Google TTS returned empty audio content.");
      const segmentPath = path.join(segmentDir, `${String(index + 1).padStart(4, "0")}-${slug(turn.speakerName)}.mp3`);
      fs.writeFileSync(segmentPath, audioBuffer);
      segments.push({
        segmentIndex: index + 1,
        speakerName: turn.speakerName,
        speakerRole: turn.speakerRole,
        voiceKey: turn.voiceKey,
        characterCount: turn.text.length,
        filePath: segmentPath,
        pauseAfterMs: Math.max(0, Math.round(turn.pauseAfterMs ?? 250)),
        renderStatus: "completed",
      });
      ssmlSegments.push({
        segmentIndex: index + 1,
        speakerName: turn.speakerName,
        speakerRole: turn.speakerRole,
        voiceKey: turn.voiceKey,
        languageCode: voice.languageCode,
        ssmlGender: voice.ssmlGender,
        speakingRate: voice.speakingRate,
        pitch: voice.pitch,
        ssml,
      });
    }
    return { tempDir, segments, ssmlSegments };
  } catch (error) {
    fs.rmSync(tempDir, { recursive: true, force: true });
    throw error;
  }
}

export async function renderGoogleIeltsListeningAudio(input: RenderGoogleIeltsListeningInput, actorId: string): Promise<ServiceResult<Record<string, unknown>>> {
  const validation = validateInput(input);
  const renderStartedAt = new Date();
  await recordAuditEvent({
    eventType: "audio_generation_requested",
    actorUserId: actorId,
    actorRole: "admin",
    entityType: "ielts_listening_audio",
    status: "started",
    metadata: {
      provider: "google_cloud_text_to_speech_adc",
      section: input.section,
      title: input.title,
      forceRerender: Boolean(input.forceRerender),
      confirmBulk: Boolean(input.confirmBulk),
    },
  });

  if (!validation.ok) {
    await recordAuditEvent({
      eventType: "audio_generation_failed",
      actorUserId: actorId,
      actorRole: "admin",
      entityType: "ielts_listening_audio",
      status: "blocked",
      errorMessage: validation.message,
      metadata: { code: validation.code, section: input.section, title: input.title },
    });
    return validation;
  }

  const scriptHash = crypto.createHash("sha256").update(JSON.stringify({
    section: input.section,
    visibleTranscript: validation.visibleTranscript,
    speakerTurns: validation.speakerTurns,
  })).digest("hex");
  const deterministicId = `gtts-ielts-listening-s${input.section}-${scriptHash.slice(0, 20)}`;
  const existing = await prisma.prodListeningAudio.findUnique({ where: { id: deterministicId } });
  if (existing && !input.forceRerender) {
    await recordAuditEvent({
      eventType: "audio_generation_failed",
      actorUserId: actorId,
      actorRole: "admin",
      entityType: "ielts_listening_audio",
      entityId: existing.id,
      status: "blocked",
      errorMessage: "Duplicate render prevented.",
      metadata: { audioUrl: existing.audioUrl, scriptHash },
    });
    return { ok: false, code: "DUPLICATE_RENDER_BLOCKED", message: "This script was already rendered. Use Re-render Audio to create a new version.", details: { audioId: existing.id, audioUrl: existing.audioUrl } };
  }

  let tempDir: string | null = null;
  try {
    const renderId = input.forceRerender ? `${deterministicId}-${Date.now()}` : deterministicId;
    const segmentRender = await renderSegments({
      renderId,
      speakerTurns: validation.speakerTurns,
      settings: input.settings,
      defaultSpeakingRate: input.speakingRate,
      defaultPitch: input.pitch,
    });
    tempDir = segmentRender.tempDir;
    const mergedTempPath = path.join(tempDir, "final.mp3");
    await mergeMp3Segments({ renderId, segments: segmentRender.segments, outputPath: mergedTempPath });

    const storage = new LocalIeltsAudioStorageAdapter();
    const saved = await storage.saveLocalAudio(mergedTempPath, { section: input.section, title: validation.title, timestamp: renderStartedAt });
    const audioValidation = await validateMp3AudioFile({
      filePath: saved.storagePath,
      publicUrl: saved.publicUrl,
      expectedTurnCount: validation.speakerTurns.length,
      actualTurnCount: segmentRender.segments.length,
    });
    const renderStatus = audioValidation.passed ? "completed" : "failed";
    const checksum = crypto.createHash("sha256").update(fs.readFileSync(saved.storagePath)).digest("hex");
    const ttsPreviewText = ttsPreviewFromTurns(validation.speakerTurns);
    const voiceConfig = {
      provider: "google_cloud_text_to_speech",
      auth: "application_default_credentials",
      projectId: PROJECT_ID,
      settings: input.settings ?? {},
      voiceSettings: input.voiceSettings ?? {},
      speakers: validation.speakerTurns.map((turn) => ({ speakerName: turn.speakerName, speakerRole: turn.speakerRole, voiceKey: turn.voiceKey })),
      pronunciation: { IELTS: "eye eltz", TOEFL: "toe full", PTE: "P T E" },
    };
    const segmentMetadata = segmentRender.segments.map((segment) => ({
      ...segment,
      filePath: path.basename(segment.filePath),
    }));

    const audio = await prisma.prodListeningAudio.create({
      data: {
        id: renderId,
        title: validation.title,
        audioUrl: saved.publicUrl,
        audioDuration: audioValidation.durationSeconds,
        speakerCount: validation.speakerCount,
        accentType: "google_tts_multi_voice",
        section: `section_${input.section}`,
        module: "IELTS Listening",
        difficulty: input.section <= 2 ? "medium" : "hard",
        targetBand: null,
        sourceType: "google_cloud_tts_adc",
        reviewStatus: renderStatus,
        createdBy: actorId,
        linkedQuestionsJson: "[]",
        copyrightStatus: "original_ielts_style_practice",
        version: 1,
      },
    });
    await prisma.prodListeningTranscript.create({
      data: {
        audioId: audio.id,
        transcript: validation.visibleTranscript,
        evidenceJson: safeJson([{ type: "visible_transcript", scriptHash, ttsPreviewText }]),
        editedBy: actorId,
      },
    });
    await prisma.audioAsset.create({
      data: {
        questionId: null,
        provider: "google_cloud_text_to_speech",
        providerVoice: validation.speakerTurns.map((turn) => turn.voiceKey).join(", "),
        accent: "multi",
        objectKey: saved.storagePath,
        cdnUrl: saved.publicUrl,
        mimeType: "audio/mpeg",
        durationSeconds: audioValidation.durationSeconds,
        sizeBytes: audioValidation.sizeBytes,
        checksum,
        transcript: validation.visibleTranscript,
        scriptJson: safeJson({
          title: validation.title,
          section: input.section,
          visibleTranscript: validation.visibleTranscript,
          ttsPreviewText,
          voiceConfig,
          segmentMetadata,
          ssmlSegments: segmentRender.ssmlSegments,
          characterCount: validation.characterCount,
          ttsCharacterCount: validation.ttsCharacterCount,
          validation: audioValidation,
          renderStartedAt: renderStartedAt.toISOString(),
          renderCompletedAt: new Date().toISOString(),
        }),
        status: renderStatus === "completed" ? "COMPLETED" : "FAILED",
      },
    });

    fs.rmSync(tempDir, { recursive: true, force: true });
    tempDir = null;

    const data = {
      success: renderStatus === "completed",
      renderId: audio.id,
      audioId: audio.id,
      title: validation.title,
      section: input.section,
      visibleTranscript: validation.visibleTranscript,
      ttsPreviewText,
      audioUrl: saved.publicUrl,
      audioStoragePath: saved.storagePath,
      durationSeconds: audioValidation.durationSeconds,
      speakerCount: validation.speakerCount,
      voiceConfig,
      segmentMetadata,
      characterCount: validation.characterCount,
      ttsCharacterCount: validation.ttsCharacterCount,
      renderStatus,
      renderError: renderStatus === "completed" ? null : "Audio validation did not pass.",
      validation: audioValidation,
      createdAt: audio.createdAt.toISOString(),
      updatedAt: audio.updatedAt.toISOString(),
    };

    await recordAuditEvent({
      eventType: renderStatus === "completed" ? "audio_generation_succeeded" : "audio_generation_failed",
      actorUserId: actorId,
      actorRole: "admin",
      entityType: "ielts_listening_audio",
      entityId: audio.id,
      status: renderStatus === "completed" ? "completed" : "failed",
      newStatus: renderStatus,
      metadata: {
        renderId: audio.id,
        section: input.section,
        speakerCount: validation.speakerCount,
        characterCount: validation.characterCount,
        ttsCharacterCount: validation.ttsCharacterCount,
        segmentCount: segmentRender.segments.length,
        voiceKeys: validation.speakerTurns.map((turn) => turn.voiceKey),
        durationSeconds: audioValidation.durationSeconds,
        outputPath: saved.storagePath,
        renderStatus,
      },
    });

    return { ok: true, data };
  } catch (error) {
    if (tempDir) fs.rmSync(tempDir, { recursive: true, force: true });
    const message = error instanceof Error ? error.message : String(error);
    await recordAuditEvent({
      eventType: "audio_generation_failed",
      actorUserId: actorId,
      actorRole: "admin",
      entityType: "ielts_listening_audio",
      status: "failed",
      errorMessage: message,
      metadata: { section: input.section, title: input.title, provider: "google_cloud_text_to_speech" },
    });
    return { ok: false, code: "GOOGLE_TTS_RENDER_FAILED", message };
  }
}

export async function publishGoogleIeltsListeningAudio(input: { audioId: string }, actorId: string): Promise<ServiceResult<Record<string, unknown>>> {
  const audio = await prisma.prodListeningAudio.findUnique({ where: { id: input.audioId } });
  if (!audio) return { ok: false, code: "AUDIO_NOT_FOUND", message: "Rendered Listening audio was not found." };
  if (audio.reviewStatus !== "completed") return { ok: false, code: "AUDIO_NOT_COMPLETED", message: "Audio cannot be published because render validation did not pass." };
  if (!audio.audioUrl) return { ok: false, code: "AUDIO_URL_MISSING", message: "Cannot publish audio without an audio URL." };
  if (!audio.audioDuration || audio.audioDuration <= 0) return { ok: false, code: "AUDIO_DURATION_INVALID", message: "Cannot publish audio because duration is missing or invalid." };
  const storagePath = path.join(process.cwd(), "public", audio.audioUrl.replace(/^\//, ""));
  if (!fs.existsSync(storagePath)) return { ok: false, code: "AUDIO_FILE_MISSING", message: "Cannot publish audio because the MP3 file is missing." };

  const updated = await prisma.prodListeningAudio.update({
    where: { id: audio.id },
    data: { reviewStatus: "published", reviewedBy: actorId },
  });
  await prisma.audioAsset.updateMany({
    where: { cdnUrl: audio.audioUrl },
    data: { status: "PUBLISHED", verifiedById: actorId, verifiedAt: new Date() },
  });
  await recordAuditEvent({
    eventType: "audio_approved",
    actorUserId: actorId,
    actorRole: "admin",
    entityType: "ielts_listening_audio",
    entityId: audio.id,
    status: "completed",
    previousStatus: audio.reviewStatus,
    newStatus: "published",
    metadata: { audioUrl: audio.audioUrl, durationSeconds: audio.audioDuration },
  });
  return {
    ok: true,
    data: {
      success: true,
      renderId: updated.id,
      audioId: updated.id,
      audioUrl: updated.audioUrl,
      durationSeconds: updated.audioDuration,
      renderStatus: updated.reviewStatus,
      publishedAt: new Date().toISOString(),
    },
  };
}
