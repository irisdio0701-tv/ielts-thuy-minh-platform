import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type {
  SignedUrlInput,
  SignedUrlResult,
  StorageProvider,
  StorageProviderName,
  StorageValidationResult,
  UploadedFileResult,
  UploadFileInput,
} from "./types";
import { getCdnUrl, getConfiguredPublicUrl } from "./url";
import { assertValidObjectKey } from "./validation";

type S3StorageConfig = {
  provider: StorageProviderName;
  bucket: string;
  region: string;
  endpoint?: string;
  accessKeyId: string;
  secretAccessKey: string;
};

function readProvider(): StorageProviderName {
  const raw = (process.env.STORAGE_PROVIDER || "s3_compatible").toLowerCase();
  if (raw === "s3" || raw === "aws" || raw === "aws_s3") return "aws_s3";
  if (raw === "r2" || raw === "cloudflare" || raw === "cloudflare_r2") return "cloudflare_r2";
  if (raw === "supabase" || raw === "supabase_s3") return "supabase_s3";
  if (raw === "local" || raw === "local_demo") return "local_demo";
  return "s3_compatible";
}

function firstEnv(names: string[]): string | undefined {
  for (const name of names) {
    const value = process.env[name];
    if (value && value.trim()) return value.trim();
  }
  return undefined;
}

export function validateS3StorageConfig(): StorageValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const provider = readProvider();

  if (provider === "local_demo") {
    warnings.push("STORAGE_PROVIDER is local_demo. This is not allowed for production uploads.");
  }

  if (!firstEnv(["STORAGE_BUCKET", "S3_BUCKET", "AWS_BUCKET", "AWS_S3_BUCKET", "R2_BUCKET"])) {
    errors.push("STORAGE_BUCKET or S3_BUCKET/R2_BUCKET is required for S3-compatible storage.");
  }

  if (!firstEnv(["STORAGE_REGION", "S3_REGION", "AWS_REGION"]) && provider !== "cloudflare_r2") {
    errors.push("STORAGE_REGION or S3_REGION/AWS_REGION is required for S3-compatible storage.");
  }

  if (!firstEnv(["STORAGE_ACCESS_KEY_ID", "S3_ACCESS_KEY_ID", "AWS_ACCESS_KEY_ID", "R2_ACCESS_KEY_ID"])) {
    errors.push("STORAGE_ACCESS_KEY_ID or S3_ACCESS_KEY_ID/R2_ACCESS_KEY_ID is required for S3-compatible storage.");
  }

  if (!firstEnv(["STORAGE_SECRET_ACCESS_KEY", "S3_SECRET_ACCESS_KEY", "AWS_SECRET_ACCESS_KEY", "R2_SECRET_ACCESS_KEY"])) {
    errors.push("STORAGE_SECRET_ACCESS_KEY or S3_SECRET_ACCESS_KEY/R2_SECRET_ACCESS_KEY is required for S3-compatible storage.");
  }

  if (
    !firstEnv([
      "CDN_BASE_URL",
      "STORAGE_PUBLIC_BASE_URL",
      "S3_PUBLIC_BASE_URL",
      "R2_PUBLIC_BASE_URL",
    ])
  ) {
    warnings.push("CDN_BASE_URL or STORAGE_PUBLIC_BASE_URL should be configured for public assets.");
  }

  return { ok: errors.length === 0, errors, warnings };
}

function getS3StorageConfig(): S3StorageConfig {
  const validation = validateS3StorageConfig();
  if (!validation.ok) {
    throw new Error(`Storage is not configured: ${validation.errors.join(" ")}`);
  }

  return {
    provider: readProvider(),
    bucket: firstEnv(["STORAGE_BUCKET", "S3_BUCKET", "AWS_BUCKET", "AWS_S3_BUCKET", "R2_BUCKET"])!,
    region: firstEnv(["STORAGE_REGION", "S3_REGION", "AWS_REGION"]) || "auto",
    endpoint: firstEnv(["STORAGE_ENDPOINT", "S3_ENDPOINT", "AWS_ENDPOINT_URL", "R2_ENDPOINT"]),
    accessKeyId: firstEnv(["STORAGE_ACCESS_KEY_ID", "S3_ACCESS_KEY_ID", "AWS_ACCESS_KEY_ID", "R2_ACCESS_KEY_ID"])!,
    secretAccessKey: firstEnv(["STORAGE_SECRET_ACCESS_KEY", "S3_SECRET_ACCESS_KEY", "AWS_SECRET_ACCESS_KEY", "R2_SECRET_ACCESS_KEY"])!,
  };
}

function createS3Client(config: S3StorageConfig): S3Client {
  return new S3Client({
    region: config.region,
    endpoint: config.endpoint,
    forcePathStyle: Boolean(config.endpoint),
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
}

function getSignedUrlExpiry(kind: "upload" | "read", input?: number): number {
  const envName = kind === "upload" ? "SIGNED_UPLOAD_EXPIRES_SECONDS" : "SIGNED_READ_EXPIRES_SECONDS";
  const parsed = Number(process.env[envName] || process.env.SIGNED_URL_EXPIRES_SECONDS || input || 900);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 900;
}

export class S3StorageProvider implements StorageProvider {
  private readonly config = getS3StorageConfig();
  private readonly client = createS3Client(this.config);

  async uploadFile(input: UploadFileInput): Promise<UploadedFileResult> {
    assertValidObjectKey(input.objectKey);

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.config.bucket,
        Key: input.objectKey,
        Body: input.body,
        ContentType: input.contentType,
        CacheControl: input.cacheControl,
        Metadata: input.metadata,
      }),
    );

    const publicUrl = this.getPublicUrl(input.objectKey);
    return {
      provider: this.config.provider,
      bucket: this.config.bucket,
      objectKey: input.objectKey,
      storageUrl: publicUrl,
      publicUrl,
      cdnUrl: getCdnUrl(input.objectKey),
      sizeBytes: input.sizeBytes,
      contentType: input.contentType,
    };
  }

  async deleteFile(objectKey: string): Promise<void> {
    assertValidObjectKey(objectKey);
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.config.bucket,
        Key: objectKey,
      }),
    );
  }

  async objectExists(objectKey: string): Promise<boolean> {
    assertValidObjectKey(objectKey);
    try {
      await this.client.send(
        new HeadObjectCommand({
          Bucket: this.config.bucket,
          Key: objectKey,
        }),
      );
      return true;
    } catch {
      return false;
    }
  }

  getPublicUrl(objectKey: string): string {
    assertValidObjectKey(objectKey);
    const cdnUrl = getCdnUrl(objectKey);
    if (cdnUrl) return cdnUrl;

    const configured = getConfiguredPublicUrl(objectKey);
    if (configured) return configured;

    if (this.config.endpoint) {
      return `${this.config.endpoint.replace(/\/+$/g, "")}/${this.config.bucket}/${objectKey}`;
    }

    return `https://${this.config.bucket}.s3.${this.config.region}.amazonaws.com/${objectKey}`;
  }

  async getSignedUploadUrl(input: SignedUrlInput): Promise<SignedUrlResult> {
    assertValidObjectKey(input.objectKey);
    const expiresIn = getSignedUrlExpiry("upload", input.expiresInSeconds);
    const command = new PutObjectCommand({
      Bucket: this.config.bucket,
      Key: input.objectKey,
      ContentType: input.contentType,
    });

    return {
      objectKey: input.objectKey,
      url: await getSignedUrl(this.client, command, { expiresIn }),
      expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
    };
  }

  async getSignedDownloadUrl(input: SignedUrlInput): Promise<SignedUrlResult> {
    assertValidObjectKey(input.objectKey);
    const expiresIn = getSignedUrlExpiry("read", input.expiresInSeconds);
    const command = new GetObjectCommand({
      Bucket: this.config.bucket,
      Key: input.objectKey,
    });

    return {
      objectKey: input.objectKey,
      url: await getSignedUrl(this.client, command, { expiresIn }),
      expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
    };
  }
}
