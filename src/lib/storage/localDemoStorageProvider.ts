import { mkdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import type {
  SignedUrlInput,
  SignedUrlResult,
  StorageProvider,
  UploadedFileResult,
  UploadFileInput,
} from "./types";
import { getConfiguredPublicUrl } from "./url";
import { assertValidObjectKey } from "./validation";

function assertDevelopmentOnly(): void {
  const appEnv = (process.env.APP_ENV || process.env.NODE_ENV || "development").toLowerCase();
  if (appEnv === "production") {
    throw new Error("local_demo storage is disabled in production. Configure S3-compatible storage.");
  }
}

function getLocalRoot(): string {
  return process.env.LOCAL_STORAGE_DIR || path.join(process.cwd(), "public", "uploads");
}

export class LocalDemoStorageProvider implements StorageProvider {
  private readonly root = getLocalRoot();
  private readonly bucket = process.env.STORAGE_BUCKET || "local-demo";

  async uploadFile(input: UploadFileInput): Promise<UploadedFileResult> {
    assertDevelopmentOnly();
    assertValidObjectKey(input.objectKey);
    const fullPath = path.join(this.root, input.objectKey);
    await mkdir(path.dirname(fullPath), { recursive: true });
    await writeFile(fullPath, input.body);

    const publicUrl = this.getPublicUrl(input.objectKey);
    return {
      provider: "local_demo",
      bucket: this.bucket,
      objectKey: input.objectKey,
      storageUrl: publicUrl,
      publicUrl,
      cdnUrl: undefined,
      sizeBytes: input.sizeBytes,
      contentType: input.contentType,
    };
  }

  async deleteFile(objectKey: string): Promise<void> {
    assertDevelopmentOnly();
    assertValidObjectKey(objectKey);
    await rm(path.join(this.root, objectKey), { force: true });
  }

  async objectExists(objectKey: string): Promise<boolean> {
    assertDevelopmentOnly();
    assertValidObjectKey(objectKey);
    try {
      await stat(path.join(this.root, objectKey));
      return true;
    } catch {
      return false;
    }
  }

  getPublicUrl(objectKey: string): string {
    assertValidObjectKey(objectKey);
    return getConfiguredPublicUrl(objectKey) || `/uploads/${objectKey}`;
  }

  async getSignedUploadUrl(input: SignedUrlInput): Promise<SignedUrlResult> {
    assertDevelopmentOnly();
    assertValidObjectKey(input.objectKey);
    const expiresIn = Number(process.env.SIGNED_URL_EXPIRES_SECONDS || 900);
    return {
      objectKey: input.objectKey,
      url: this.getPublicUrl(input.objectKey),
      expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
    };
  }

  async getSignedDownloadUrl(input: SignedUrlInput): Promise<SignedUrlResult> {
    assertDevelopmentOnly();
    assertValidObjectKey(input.objectKey);
    const expiresIn = Number(process.env.SIGNED_URL_EXPIRES_SECONDS || 900);
    return {
      objectKey: input.objectKey,
      url: this.getPublicUrl(input.objectKey),
      expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
    };
  }
}
