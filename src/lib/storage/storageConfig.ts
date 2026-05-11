import { validateS3StorageConfig } from "./s3StorageProvider";
import type { StorageProviderName } from "./types";
import { getAllowedMimeTypes, getMaxFileSizeBytes } from "./validation";

export type SpeakingMediaStorageStatus = {
  configured: boolean;
  provider: StorageProviderName | "missing";
  bucketName: string | null;
  endpointPresent: boolean;
  accessKeyPresent: boolean;
  secretKeyPresent: boolean;
  publicBaseUrlPresent: boolean;
  signedUploadEnabled: boolean;
  signedReadEnabled: boolean;
  signedUploadExpiresSeconds: number;
  signedReadExpiresSeconds: number;
  maxUploadMb: number;
  allowedMimeTypes: string[];
  localDemoProvider: boolean;
  fallbackTextEnabled: boolean;
  productionBlocker: boolean;
  warnings: string[];
  errors: string[];
};

function firstEnv(names: string[]): string | undefined {
  for (const name of names) {
    const value = process.env[name];
    if (value && value.trim()) return value.trim();
  }
  return undefined;
}

function readProvider(): SpeakingMediaStorageStatus["provider"] {
  const raw = (process.env.STORAGE_PROVIDER || "").trim().toLowerCase();
  if (!raw) {
    if (firstEnv(["S3_BUCKET", "R2_BUCKET", "STORAGE_BUCKET"])) return "s3_compatible";
    return "missing";
  }
  if (raw === "s3" || raw === "aws" || raw === "aws_s3") return "aws_s3";
  if (raw === "r2" || raw === "cloudflare" || raw === "cloudflare_r2") return "cloudflare_r2";
  if (raw === "supabase" || raw === "supabase_s3") return "supabase_s3";
  if (raw === "local" || raw === "local_demo") return "local_demo";
  return "s3_compatible";
}

function positiveInt(name: string, fallback: number): number {
  const parsed = Number(process.env[name]);
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : fallback;
}

export function getSpeakingMediaStorageStatus(): SpeakingMediaStorageStatus {
  const provider = readProvider();
  const bucketName =
    firstEnv(["STORAGE_BUCKET", "S3_BUCKET", "AWS_BUCKET", "AWS_S3_BUCKET", "R2_BUCKET"]) || null;
  const endpointPresent = Boolean(firstEnv(["STORAGE_ENDPOINT", "S3_ENDPOINT", "AWS_ENDPOINT_URL", "R2_ENDPOINT"]));
  const accessKeyPresent = Boolean(firstEnv(["STORAGE_ACCESS_KEY_ID", "S3_ACCESS_KEY_ID", "AWS_ACCESS_KEY_ID", "R2_ACCESS_KEY_ID"]));
  const secretKeyPresent = Boolean(firstEnv(["STORAGE_SECRET_ACCESS_KEY", "S3_SECRET_ACCESS_KEY", "AWS_SECRET_ACCESS_KEY", "R2_SECRET_ACCESS_KEY"]));
  const publicBaseUrlPresent = Boolean(firstEnv(["STORAGE_PUBLIC_BASE_URL", "S3_PUBLIC_BASE_URL", "R2_PUBLIC_BASE_URL", "CDN_BASE_URL"]));
  const localDemoProvider = provider === "local_demo";
  const warnings: string[] = [];
  const errors: string[] = [];

  if (provider === "missing") warnings.push("No object storage provider is configured. Speaking text fallback remains available.");
  if (localDemoProvider) warnings.push("local_demo storage is for development only and is not a production Speaking audio backend.");

  if (provider !== "missing" && !localDemoProvider) {
    const validation = validateS3StorageConfig();
    warnings.push(...validation.warnings);
    errors.push(...validation.errors);
  }

  const configured = provider !== "missing" && !localDemoProvider && errors.length === 0;
  const signedUploadExpiresSeconds = positiveInt("SIGNED_UPLOAD_EXPIRES_SECONDS", positiveInt("SIGNED_URL_EXPIRES_SECONDS", 600));
  const signedReadExpiresSeconds = positiveInt("SIGNED_READ_EXPIRES_SECONDS", positiveInt("SIGNED_URL_EXPIRES_SECONDS", 600));
  const maxUploadMb = Math.round(getMaxFileSizeBytes("student_recording") / 1024 / 1024);
  const allowedMimeTypes = Array.from(getAllowedMimeTypes("student_recording")).sort();

  return {
    configured,
    provider,
    bucketName,
    endpointPresent,
    accessKeyPresent,
    secretKeyPresent,
    publicBaseUrlPresent,
    signedUploadEnabled: configured,
    signedReadEnabled: configured,
    signedUploadExpiresSeconds,
    signedReadExpiresSeconds,
    maxUploadMb,
    allowedMimeTypes,
    localDemoProvider,
    fallbackTextEnabled: true,
    productionBlocker: !configured,
    warnings,
    errors,
  };
}

export function getStorageEnvPresenceReport() {
  const status = getSpeakingMediaStorageStatus();
  return {
    provider: status.provider,
    configured: status.configured,
    bucketPresent: Boolean(status.bucketName),
    endpointPresent: status.endpointPresent,
    accessKeyPresent: status.accessKeyPresent,
    secretKeyPresent: status.secretKeyPresent,
    publicBaseUrlPresent: status.publicBaseUrlPresent,
    signedUploadExpiresSeconds: status.signedUploadExpiresSeconds,
    signedReadExpiresSeconds: status.signedReadExpiresSeconds,
    allowedMimeTypes: status.allowedMimeTypes,
    maxUploadMb: status.maxUploadMb,
  };
}
