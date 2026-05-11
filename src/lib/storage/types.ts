export type StorageProviderName =
  | "aws_s3"
  | "cloudflare_r2"
  | "supabase_s3"
  | "s3_compatible"
  | "local_demo";

export type StorageAccess = "public" | "private";

export type StorageFileCategory =
  | "listening_audio"
  | "student_recording"
  | "question_image"
  | "import_file"
  | "export_file"
  | "generic";

export type GeneratedObjectKeyInput = {
  category: StorageFileCategory;
  filename: string;
  questionId?: string;
  userId?: string;
  attemptId?: string;
  version?: number | string;
  date?: Date;
};

export type UploadFileInput = {
  objectKey: string;
  body: Uint8Array | Buffer;
  contentType: string;
  sizeBytes: number;
  access?: StorageAccess;
  cacheControl?: string;
  metadata?: Record<string, string>;
};

export type UploadedFileResult = {
  provider: StorageProviderName;
  bucket: string;
  objectKey: string;
  storageUrl: string;
  publicUrl?: string;
  cdnUrl?: string;
  sizeBytes: number;
  contentType: string;
};

export type SignedUrlInput = {
  objectKey: string;
  contentType?: string;
  expiresInSeconds?: number;
  access?: StorageAccess;
};

export type SignedUrlResult = {
  objectKey: string;
  url: string;
  expiresAt: string;
};

export type StorageValidationResult = {
  ok: boolean;
  errors: string[];
  warnings: string[];
};

export interface StorageProvider {
  uploadFile(input: UploadFileInput): Promise<UploadedFileResult>;
  deleteFile(objectKey: string): Promise<void>;
  objectExists(objectKey: string): Promise<boolean>;
  getPublicUrl(objectKey: string): string;
  getSignedUploadUrl(input: SignedUrlInput): Promise<SignedUrlResult>;
  getSignedDownloadUrl(input: SignedUrlInput): Promise<SignedUrlResult>;
}
