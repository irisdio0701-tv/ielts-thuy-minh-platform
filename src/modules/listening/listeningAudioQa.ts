import { createHash } from "crypto";
import fs from "fs";
import path from "path";
import { prisma } from "@/lib/prisma";
import { OpenAITtsProvider } from "@/lib/ai/audio/openaiTtsProvider";
import { recordAuditEvent } from "@/modules/ops/auditEvent";

type ServiceResult<T> = { ok: true; data: T } | { ok: false; code: string; message: string; details?: unknown };

export type ListeningAudioStatus = "missing" | "generated" | "needs_review" | "approved" | "rejected";

export type ListeningAudioReadiness = {
  sectionId: string;
  mockTestId: string;
  title: string;
  contentStatus: string | null;
  audioUrl: string | null;
  scriptPresent: boolean;
  audioStatus: ListeningAudioStatus;
  ttsProvider: string | null;
  ttsVoice: string | null;
  audioDurationSeconds: number | null;
  scriptHash: string | null;
  audioVersion: number;
  generatedAt: string | null;
  reviewedAt: string | null;
  reviewedBy: string | null;
  learnerReady: boolean;
  canGenerate: boolean;
  canApprove: boolean;
  warning: string | null;
  blockingReason: string | null;
};

function parseJson(value: string | null | undefined): Record<string, unknown> {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

function safeJson(value: unknown) {
  return JSON.stringify(value ?? {});
}

function stringValue(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function numberValue(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function getAudioScript(settings: Record<string, unknown>) {
  return stringValue(settings.audioScript) || stringValue(settings.transcript) || stringValue(settings.script) || stringValue(settings.listeningScript) || stringValue(settings.ttsText);
}

export function isTtsConfigured() {
  return Boolean(process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY_TTS);
}

export function audioReadinessFromSection(section: { id: string; mockTestId: string; title: string; settingsJson: string }): ListeningAudioReadiness {
  const settings = parseJson(section.settingsJson);
  const audioUrl = stringValue(settings.audioUrl) || stringValue(settings.audioPath);
  const configuredStatus = stringValue(settings.audioStatus) as ListeningAudioStatus | null;
  const audioStatus: ListeningAudioStatus = configuredStatus && ["missing", "generated", "needs_review", "approved", "rejected"].includes(configuredStatus)
    ? configuredStatus
    : audioUrl ? "generated" : "missing";
  const script = getAudioScript(settings);
  const learnerReady = audioStatus === "approved" && Boolean(audioUrl);
  const blockingReason = learnerReady
    ? null
    : !audioUrl
      ? "Audio URL is missing."
      : audioStatus !== "approved"
        ? `Audio status is ${audioStatus}; admin approval is required.`
        : null;
  return {
    sectionId: section.id,
    mockTestId: section.mockTestId,
    title: section.title,
    contentStatus: stringValue(settings.contentStatus) || stringValue(settings.status),
    audioUrl,
    scriptPresent: Boolean(script),
    audioStatus,
    ttsProvider: stringValue(settings.ttsProvider),
    ttsVoice: stringValue(settings.ttsVoice),
    audioDurationSeconds: numberValue(settings.audioDurationSeconds),
    scriptHash: stringValue(settings.scriptHash),
    audioVersion: numberValue(settings.audioVersion) ?? 0,
    generatedAt: stringValue(settings.generatedAt),
    reviewedAt: stringValue(settings.reviewedAt),
    reviewedBy: stringValue(settings.reviewedBy),
    learnerReady,
    canGenerate: Boolean(script),
    canApprove: Boolean(audioUrl),
    warning: !script ? "No script/transcript is stored in section settings, so TTS generation is blocked." : !isTtsConfigured() ? "TTS is not configured. Add the required environment variable to generate audio." : null,
    blockingReason,
  };
}

export async function getListeningAudioReadinessDashboard(input: {
  limit?: number;
  page?: number;
  audioStatus?: string;
  learnerReady?: string;
  search?: string;
} = {}) {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 200);
  const page = Math.max(input.page ?? 1, 1);
  const search = input.search?.trim() || "";
  const sections = await prisma.prodMockTestSection.findMany({
    where: {
      skill: "listening",
      ...(search ? { OR: [{ title: { contains: search } }, { id: { contains: search } }, { mockTestId: { contains: search } }] } : {}),
    },
    orderBy: [{ mockTestId: "asc" }, { sortOrder: "asc" }],
    take: 5000,
  });
  const allRows = sections.map(audioReadinessFromSection);
  const filteredRows = allRows
    .filter((row) => !input.audioStatus || input.audioStatus === "all" || row.audioStatus === input.audioStatus)
    .filter((row) => {
      if (!input.learnerReady || input.learnerReady === "all") return true;
      return input.learnerReady === "yes" ? row.learnerReady : !row.learnerReady;
    });
  const counts: Record<ListeningAudioStatus | "learnerReady" | "total", number> = {
    total: allRows.length,
    missing: 0,
    generated: 0,
    needs_review: 0,
    approved: 0,
    rejected: 0,
    learnerReady: 0,
  };
  for (const row of allRows) {
    counts[row.audioStatus] += 1;
    if (row.learnerReady) counts.learnerReady += 1;
  }
  const totalFiltered = filteredRows.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / limit));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * limit;
  return {
    ttsConfigured: isTtsConfigured(),
    counts,
    page: safePage,
    pageSize: limit,
    totalFiltered,
    totalPages,
    filters: {
      audioStatus: input.audioStatus || "all",
      learnerReady: input.learnerReady || "all",
      search,
    },
    rows: filteredRows.slice(start, start + limit),
  };
}

export async function generateListeningAudioForSection(input: { sectionId: string; actorId: string; voice?: string }): Promise<ServiceResult<ListeningAudioReadiness>> {
  const section = await prisma.prodMockTestSection.findUnique({ where: { id: input.sectionId } });
  if (!section || section.skill !== "listening") {
    await recordAuditEvent({ eventType: "audio_generation_failed", actorUserId: input.actorId, entityType: "listening_section", entityId: input.sectionId, status: "failed", errorMessage: "Listening section was not found." });
    return { ok: false, code: "SECTION_NOT_FOUND", message: "Listening section was not found." };
  }
  const settings = parseJson(section.settingsJson);
  const script = getAudioScript(settings);
  await recordAuditEvent({ eventType: "audio_generation_requested", actorUserId: input.actorId, entityType: "listening_section", entityId: section.id, status: "started", metadata: { voice: input.voice || null } });
  if (!script) {
    await recordAuditEvent({ eventType: "audio_generation_failed", actorUserId: input.actorId, entityType: "listening_section", entityId: section.id, status: "failed", errorMessage: "Missing script/transcript." });
    return { ok: false, code: "MISSING_SCRIPT", message: "Cannot generate audio because this Listening section has no script or transcript in settings." };
  }
  if (!isTtsConfigured()) {
    await recordAuditEvent({ eventType: "audio_generation_failed", actorUserId: input.actorId, entityType: "listening_section", entityId: section.id, status: "failed", errorMessage: "TTS is not configured." });
    return { ok: false, code: "TTS_NOT_CONFIGURED", message: "TTS is not configured. Add the required environment variable to generate audio." };
  }

  await recordAuditEvent({ eventType: "audio_generation_started", actorUserId: input.actorId, entityType: "listening_section", entityId: section.id, status: "started" });
  const provider = new OpenAITtsProvider();
  const rendered = await provider.renderListeningAudio({ userId: input.actorId, text: script, voice: input.voice, format: "mp3" });
  const version = Math.max(0, numberValue(settings.audioVersion) ?? 0) + 1;
  const publicDir = path.join(process.cwd(), "public", "assets", "ielts", "listening-audio-qa");
  fs.mkdirSync(publicDir, { recursive: true });
  const fileName = `${section.id}-v${version}.mp3`;
  const filePath = path.join(publicDir, fileName);
  fs.writeFileSync(filePath, rendered.audioBuffer);
  const audioUrl = `/assets/ielts/listening-audio-qa/${fileName}`;
  const updatedSettings = {
    ...settings,
    audioUrl,
    audioStatus: "needs_review",
    ttsProvider: "openai",
    ttsVoice: rendered.voice,
    ttsModel: rendered.model,
    audioMimeType: rendered.mimeType,
    audioSizeBytes: rendered.sizeBytes,
    audioChecksum: rendered.checksum,
    audioVersion: version,
    scriptHash: createHash("sha256").update(script).digest("hex"),
    generatedAt: new Date().toISOString(),
    generatedBy: input.actorId,
    reviewedAt: null,
    reviewedBy: null,
  };
  const updated = await prisma.prodMockTestSection.update({ where: { id: section.id }, data: { settingsJson: safeJson(updatedSettings) } });
  await recordAuditEvent({
    eventType: "audio_generation_succeeded",
    actorUserId: input.actorId,
    entityType: "listening_section",
    entityId: section.id,
    status: "completed",
    previousStatus: stringValue(settings.audioStatus),
    newStatus: "needs_review",
    metadata: { audioUrl, audioVersion: version, ttsProvider: "openai", ttsVoice: rendered.voice },
  });
  return { ok: true, data: audioReadinessFromSection(updated) };
}

export async function approveListeningAudio(input: { sectionId: string; actorId: string }): Promise<ServiceResult<ListeningAudioReadiness>> {
  const section = await prisma.prodMockTestSection.findUnique({ where: { id: input.sectionId } });
  if (!section || section.skill !== "listening") return { ok: false, code: "SECTION_NOT_FOUND", message: "Listening section was not found." };
  const settings = parseJson(section.settingsJson);
  const audioUrl = stringValue(settings.audioUrl) || stringValue(settings.audioPath);
  if (!audioUrl) return { ok: false, code: "AUDIO_MISSING", message: "Cannot approve Listening audio before an audio URL exists." };
  const updated = await prisma.prodMockTestSection.update({
    where: { id: section.id },
    data: { settingsJson: safeJson({ ...settings, audioUrl, audioStatus: "approved", reviewedAt: new Date().toISOString(), reviewedBy: input.actorId }) },
  });
  await recordAuditEvent({
    eventType: "audio_approved",
    actorUserId: input.actorId,
    entityType: "listening_section",
    entityId: section.id,
    status: "completed",
    previousStatus: stringValue(settings.audioStatus),
    newStatus: "approved",
    metadata: { audioUrl },
  });
  return { ok: true, data: audioReadinessFromSection(updated) };
}

export async function rejectListeningAudio(input: { sectionId: string; actorId: string; reason?: string }): Promise<ServiceResult<ListeningAudioReadiness>> {
  const section = await prisma.prodMockTestSection.findUnique({ where: { id: input.sectionId } });
  if (!section || section.skill !== "listening") return { ok: false, code: "SECTION_NOT_FOUND", message: "Listening section was not found." };
  const settings = parseJson(section.settingsJson);
  const updated = await prisma.prodMockTestSection.update({
    where: { id: section.id },
    data: { settingsJson: safeJson({ ...settings, audioStatus: "rejected", rejectionReason: input.reason || "Rejected during audio QA.", reviewedAt: new Date().toISOString(), reviewedBy: input.actorId }) },
  });
  await recordAuditEvent({
    eventType: "audio_rejected",
    actorUserId: input.actorId,
    entityType: "listening_section",
    entityId: section.id,
    status: "completed",
    previousStatus: stringValue(settings.audioStatus),
    newStatus: "rejected",
    metadata: { reason: input.reason || "Rejected during audio QA." },
  });
  return { ok: true, data: audioReadinessFromSection(updated) };
}
