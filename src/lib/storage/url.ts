import type { GeneratedObjectKeyInput, StorageFileCategory } from "./types";

function trimSlashes(value: string): string {
  return value.replace(/^\/+|\/+$/g, "");
}

export function sanitizeFilename(filename: string): string {
  const safe = filename
    .normalize("NFKD")
    .replace(/[^\w.\-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();

  return safe || `file-${Date.now()}`;
}

function yyyyMmDd(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getCategoryPrefix(category: StorageFileCategory): string {
  switch (category) {
    case "listening_audio":
      return "listening/audio";
    case "student_recording":
      return "student-recordings";
    case "question_image":
      return "questions/images";
    case "import_file":
      return "imports";
    case "export_file":
      return "exports";
    default:
      return "assets";
  }
}

export function generateObjectKey(input: GeneratedObjectKeyInput): string {
  const filename = sanitizeFilename(input.filename);
  const version = input.version ? `v${input.version}` : "v1";
  const date = yyyyMmDd(input.date ?? new Date());

  if (input.category === "listening_audio") {
    if (!input.questionId) throw new Error("questionId is required for listening audio.");
    return `${getCategoryPrefix(input.category)}/${trimSlashes(input.questionId)}/${version}/${filename}`;
  }

  if (input.category === "question_image") {
    if (!input.questionId) throw new Error("questionId is required for question images.");
    return `${getCategoryPrefix(input.category)}/${trimSlashes(input.questionId)}/${filename}`;
  }

  if (input.category === "student_recording") {
    if (!input.userId || !input.attemptId) {
      throw new Error("userId and attemptId are required for student recordings.");
    }
    return `${getCategoryPrefix(input.category)}/${trimSlashes(input.userId)}/${trimSlashes(
      input.attemptId,
    )}/${filename}`;
  }

  if (input.category === "export_file" || input.category === "import_file") {
    return `${getCategoryPrefix(input.category)}/${date}/${filename}`;
  }

  return `${getCategoryPrefix(input.category)}/${date}/${filename}`;
}

export function joinBaseUrl(baseUrl: string | undefined, objectKey: string): string | undefined {
  if (!baseUrl) return undefined;
  return `${baseUrl.replace(/\/+$/g, "")}/${trimSlashes(objectKey)}`;
}

export function getCdnUrl(objectKey: string): string | undefined {
  return joinBaseUrl(process.env.CDN_BASE_URL, objectKey);
}

export function getConfiguredPublicUrl(objectKey: string): string | undefined {
  return joinBaseUrl(
    process.env.STORAGE_PUBLIC_BASE_URL ||
      process.env.S3_PUBLIC_BASE_URL ||
      process.env.R2_PUBLIC_BASE_URL,
    objectKey,
  );
}
