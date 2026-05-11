import type { StorageFileCategory, StorageValidationResult } from "./types";

const AUDIO_MIME_TYPES = new Set([
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/mp4",
  "audio/m4a",
  "audio/aac",
  "audio/webm",
  "audio/ogg",
]);

const IMAGE_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/svg+xml",
]);

const IMPORT_MIME_TYPES = new Set([
  "text/csv",
  "application/json",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
  "application/octet-stream",
]);

function readPositiveNumber(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function getMaxFileSizeBytes(category: StorageFileCategory): number {
  if (category === "student_recording") {
    return readPositiveNumber("SPEAKING_UPLOAD_MAX_MB", readPositiveNumber("MAX_AUDIO_UPLOAD_MB", 100)) * 1024 * 1024;
  }

  if (category === "listening_audio") {
    return readPositiveNumber("MAX_AUDIO_UPLOAD_MB", 100) * 1024 * 1024;
  }

  if (category === "question_image") {
    return readPositiveNumber("MAX_IMAGE_UPLOAD_MB", 20) * 1024 * 1024;
  }

  if (category === "import_file" || category === "export_file") {
    return readPositiveNumber("MAX_IMPORT_UPLOAD_MB", 50) * 1024 * 1024;
  }

  return readPositiveNumber("MAX_UPLOAD_MB", 50) * 1024 * 1024;
}

export function getAllowedMimeTypes(category: StorageFileCategory): Set<string> {
  if (category === "student_recording") {
    const configured = process.env.SPEAKING_UPLOAD_ALLOWED_MIME || process.env.SPEAKING_ALLOWED_MIME_TYPES;
    if (configured) {
      return new Set(
        configured
          .split(",")
          .map((item) => item.trim().toLowerCase())
          .filter(Boolean),
      );
    }
  }

  if (category === "listening_audio" || category === "student_recording") return AUDIO_MIME_TYPES;
  if (category === "question_image") return IMAGE_MIME_TYPES;
  if (category === "import_file" || category === "export_file") return IMPORT_MIME_TYPES;
  return new Set();
}

export function validateFileType(
  mimeType: string,
  category: StorageFileCategory,
): StorageValidationResult {
  const normalized = mimeType.trim().toLowerCase();
  const allowed = getAllowedMimeTypes(category);
  const errors: string[] = [];

  if (!normalized) {
    errors.push("Missing file MIME type.");
  } else if (
    (category === "listening_audio" || category === "student_recording") &&
    !allowed.has(normalized)
  ) {
    errors.push(`Unsupported audio MIME type: ${mimeType}`);
  } else if (category === "question_image" && !allowed.has(normalized)) {
    errors.push(`Unsupported image MIME type: ${mimeType}`);
  } else if (
    (category === "import_file" || category === "export_file") &&
    !allowed.has(normalized)
  ) {
    errors.push(`Unsupported import/export MIME type: ${mimeType}`);
  }

  return { ok: errors.length === 0, errors, warnings: [] };
}

export function validateFileSize(
  sizeBytes: number,
  category: StorageFileCategory,
): StorageValidationResult {
  const maxBytes = getMaxFileSizeBytes(category);
  const errors: string[] = [];

  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    errors.push("File is empty or has an invalid size.");
  } else if (sizeBytes > maxBytes) {
    errors.push(
      `File is too large. Maximum allowed size is ${Math.round(maxBytes / 1024 / 1024)} MB.`,
    );
  }

  return { ok: errors.length === 0, errors, warnings: [] };
}

export function assertValidObjectKey(objectKey: string): void {
  if (!objectKey || objectKey.trim() !== objectKey) {
    throw new Error("Storage object key is missing or malformed.");
  }

  if (
    objectKey.includes("..") ||
    objectKey.startsWith("/") ||
    objectKey.includes("\\") ||
    /[\u0000-\u001f]/.test(objectKey)
  ) {
    throw new Error("Storage object key contains unsafe path characters.");
  }
}

export function assertValidUpload(
  mimeType: string,
  sizeBytes: number,
  category: StorageFileCategory,
): void {
  const typeResult = validateFileType(mimeType, category);
  const sizeResult = validateFileSize(sizeBytes, category);
  const errors = [...typeResult.errors, ...sizeResult.errors];

  if (errors.length > 0) {
    throw new Error(errors.join(" "));
  }
}
