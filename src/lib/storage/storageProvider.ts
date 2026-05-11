import { LocalDemoStorageProvider } from "./localDemoStorageProvider";
import { S3StorageProvider, validateS3StorageConfig } from "./s3StorageProvider";
import type { StorageProvider, StorageValidationResult } from "./types";

export function validateStorageConfig(): StorageValidationResult {
  const provider = (process.env.STORAGE_PROVIDER || "local_demo").toLowerCase();
  const appEnv = (process.env.APP_ENV || process.env.NODE_ENV || "development").toLowerCase();

  if (provider === "local_demo" || provider === "local") {
    const errors: string[] = [];
    const warnings = ["local_demo storage is for development only."];
    if (appEnv === "production") {
      errors.push("Production must use S3-compatible object storage, not local_demo.");
    }
    return { ok: errors.length === 0, errors, warnings };
  }

  return validateS3StorageConfig();
}

export function getStorageProvider(): StorageProvider {
  const provider = (process.env.STORAGE_PROVIDER || "local_demo").toLowerCase();

  if (provider === "local_demo" || provider === "local") {
    return new LocalDemoStorageProvider();
  }

  return new S3StorageProvider();
}
