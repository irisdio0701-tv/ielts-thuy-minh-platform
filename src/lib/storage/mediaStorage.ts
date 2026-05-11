import { randomBytes } from "node:crypto";
import { getStorageProvider } from "./storageProvider";
import { getSpeakingMediaStorageStatus } from "./storageConfig";
import type { SignedUrlResult } from "./types";
import { assertValidObjectKey, assertValidUpload, validateFileSize, validateFileType } from "./validation";

export type SpeakingUploadValidation = {
  ok: boolean;
  errors: string[];
};

function safePathSegment(value: string): string {
  return value
    .trim()
    .replace(/[^A-Za-z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 120) || "unknown";
}

function extensionForMime(mimeType: string, filename?: string): string {
  const fromName = filename?.split(".").pop()?.toLowerCase();
  if (fromName && /^[a-z0-9]{2,5}$/.test(fromName)) return fromName;
  switch (mimeType.toLowerCase()) {
    case "audio/mp4":
    case "audio/m4a":
      return "m4a";
    case "audio/mpeg":
    case "audio/mp3":
      return "mp3";
    case "audio/wav":
    case "audio/x-wav":
      return "wav";
    case "audio/ogg":
      return "ogg";
    case "audio/webm":
    default:
      return "webm";
  }
}

export function createSpeakingObjectKey(input: {
  userId: string;
  submissionId: string;
  mimeType: string;
  filename?: string;
  date?: Date;
}) {
  const date = input.date ?? new Date();
  const timestamp = date.toISOString().replace(/[-:.TZ]/g, "").slice(0, 14);
  const random = randomBytes(12).toString("hex");
  const ext = extensionForMime(input.mimeType, input.filename);
  const userId = safePathSegment(input.userId);
  const submissionId = safePathSegment(input.submissionId);
  const objectKey = `speaking/raw/${userId}/${submissionId}/${timestamp}-${random}.${ext}`;
  assertValidObjectKey(objectKey);
  return objectKey;
}

export function validateSpeakingAudioUpload(input: {
  mimeType: string;
  fileSizeBytes: number;
}): SpeakingUploadValidation {
  const type = validateFileType(input.mimeType, "student_recording");
  const size = validateFileSize(input.fileSizeBytes, "student_recording");
  return { ok: type.ok && size.ok, errors: [...type.errors, ...size.errors] };
}

export function assertSpeakingAudioUpload(input: { mimeType: string; fileSizeBytes: number }) {
  assertValidUpload(input.mimeType, input.fileSizeBytes, "student_recording");
}

export async function createSpeakingSignedUpload(input: {
  objectKey: string;
  mimeType: string;
}): Promise<SignedUrlResult> {
  const status = getSpeakingMediaStorageStatus();
  if (!status.configured) {
    throw new Error("STORAGE_NOT_CONFIGURED");
  }
  const provider = getStorageProvider();
  return provider.getSignedUploadUrl({
    objectKey: input.objectKey,
    contentType: input.mimeType,
    expiresInSeconds: status.signedUploadExpiresSeconds,
    access: "private",
  });
}

export async function createSpeakingSignedRead(objectKey: string): Promise<SignedUrlResult> {
  const status = getSpeakingMediaStorageStatus();
  if (!status.configured) {
    throw new Error("STORAGE_NOT_CONFIGURED");
  }
  const provider = getStorageProvider();
  return provider.getSignedDownloadUrl({
    objectKey,
    expiresInSeconds: status.signedReadExpiresSeconds,
    access: "private",
  });
}

export async function verifyMediaObjectExists(objectKey: string): Promise<boolean> {
  if (process.env.MEDIA_STORAGE_SKIP_HEAD_VERIFY === "true") return true;
  const provider = getStorageProvider();
  return provider.objectExists(objectKey);
}

export function getSpeakingStorageUnavailableMessage() {
  return "Audio upload is not configured yet. You can continue with text response fallback.";
}

export async function enqueueSpeakingTranscription(assetId: string) {
  return {
    queued: false,
    assetId,
    reason: "queue_not_configured",
    transcriptStatus: "none" as const,
  };
}

export async function enqueueSpeakingAiFeedback(submissionId: string) {
  return {
    queued: false,
    submissionId,
    reason: "queue_not_configured",
    feedbackStatus: "pending_teacher_review" as const,
  };
}
