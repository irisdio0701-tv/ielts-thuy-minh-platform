import { NextRequest, NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import {
  assertValidUpload,
  generateObjectKey,
  getStorageProvider,
  type StorageFileCategory,
} from "@/lib/storage";

type UploadUrlRequest = {
  category: StorageFileCategory;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  questionId?: string;
  userId?: string;
  attemptId?: string;
  version?: number | string;
  access?: "public" | "private";
};

export async function POST(request: NextRequest) {
  const auth = requireAnyRole(["teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as Partial<UploadUrlRequest>;

    if (!body.category || !body.filename || !body.mimeType || !body.sizeBytes) {
      return NextResponse.json(
        { error: "category, filename, mimeType, and sizeBytes are required." },
        { status: 400 },
      );
    }

    assertValidUpload(body.mimeType, body.sizeBytes, body.category);

    const objectKey = generateObjectKey({
      category: body.category,
      filename: body.filename,
      questionId: body.questionId,
      userId: body.userId,
      attemptId: body.attemptId,
      version: body.version,
    });

    const storage = getStorageProvider();
    const signed = await storage.getSignedUploadUrl({
      objectKey,
      contentType: body.mimeType,
      access: body.access || "private",
    });

    return NextResponse.json({
      ok: true,
      objectKey,
      uploadUrl: signed.url,
      expiresAt: signed.expiresAt,
      deliveryUrl: storage.getPublicUrl(objectKey),
      access: body.access || "private",
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to create signed upload URL." },
      { status: 400 },
    );
  }
}
