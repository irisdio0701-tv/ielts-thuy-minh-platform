import { NextRequest, NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getStorageProvider } from "@/lib/storage";
import { assertValidObjectKey } from "@/lib/storage/validation";

type DownloadUrlRequest = {
  objectKey: string;
  expiresInSeconds?: number;
};

export async function POST(request: NextRequest) {
  const auth = requireAnyRole(["teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as Partial<DownloadUrlRequest>;
    if (!body.objectKey) {
      return NextResponse.json({ error: "objectKey is required." }, { status: 400 });
    }

    assertValidObjectKey(body.objectKey);
    const storage = getStorageProvider();
    const signed = await storage.getSignedDownloadUrl({
      objectKey: body.objectKey,
      expiresInSeconds: body.expiresInSeconds,
      access: "private",
    });

    return NextResponse.json({
      ok: true,
      objectKey: body.objectKey,
      downloadUrl: signed.url,
      expiresAt: signed.expiresAt,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to create signed download URL." },
      { status: 400 },
    );
  }
}
