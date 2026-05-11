import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import {
  createSpeakingObjectKey,
  createSpeakingSignedUpload,
  getSpeakingStorageUnavailableMessage,
  validateSpeakingAudioUpload,
} from "@/lib/storage/mediaStorage";
import { getSpeakingMediaStorageStatus } from "@/lib/storage/storageConfig";
import { recordAuditEvent } from "@/modules/ops/auditEvent";
import {
  assertSpeakingSubmissionOwner,
  createPendingSpeakingAudioAsset,
} from "@/modules/speaking/speakingAudioAssets";

async function audit(input: Parameters<typeof recordAuditEvent>[0]) {
  try {
    await recordAuditEvent(input);
  } catch {
    // Upload safety must not depend on logging availability.
  }
}

export async function POST(request: Request) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const submissionId = typeof body.submissionId === "string" ? body.submissionId.trim() : "";
  const mimeType = typeof body.mimeType === "string" ? body.mimeType.trim().toLowerCase() : "";
  const filename = typeof body.filename === "string" ? body.filename.trim() : undefined;
  const fileSizeBytes = typeof body.fileSizeBytes === "number" ? body.fileSizeBytes : Number(body.fileSizeBytes);
  const durationSeconds = typeof body.durationSeconds === "number" && Number.isFinite(body.durationSeconds) ? body.durationSeconds : null;

  if (!submissionId) {
    return NextResponse.json(fail("SUBMISSION_ID_REQUIRED", "submissionId is required before starting audio upload."), { status: 400 });
  }

  const ownership = await assertSpeakingSubmissionOwner(submissionId, auth.userId);
  if (!ownership.ok) {
    return NextResponse.json(fail(ownership.code, ownership.message), { status: ownership.status });
  }

  const validation = validateSpeakingAudioUpload({ mimeType, fileSizeBytes });
  if (!validation.ok) {
    return NextResponse.json(fail("INVALID_AUDIO_UPLOAD", validation.errors.join(" ")), { status: 400 });
  }

  const storageStatus = getSpeakingMediaStorageStatus();
  if (!storageStatus.configured) {
    await audit({
      eventType: "speaking_audio_upload_blocked",
      actorUserId: auth.userId,
      actorRole: auth.role,
      entityType: "speaking_submission",
      entityId: submissionId,
      status: "blocked",
      metadata: { reason: "storage_not_configured", provider: storageStatus.provider },
    });
    return NextResponse.json(
      fail("STORAGE_NOT_CONFIGURED", getSpeakingStorageUnavailableMessage()),
      { status: 503 },
    );
  }

  const objectKey = createSpeakingObjectKey({
    userId: auth.userId,
    submissionId,
    mimeType,
    filename,
  });
  const signed = await createSpeakingSignedUpload({ objectKey, mimeType });
  const asset = await createPendingSpeakingAudioAsset({
    submissionId,
    userId: auth.userId,
    objectKey,
    mimeType,
    fileSizeBytes,
    durationSeconds,
    signedUploadExpiresAt: signed.expiresAt,
  });

  await audit({
    eventType: "speaking_audio_upload_initialized",
    actorUserId: auth.userId,
    actorRole: auth.role,
    entityType: "speaking_audio_asset",
    entityId: asset.id,
    status: "pending",
    metadata: { submissionId, mimeType, fileSizeBytes, objectKey },
  });

  return NextResponse.json(
    ok({
      uploadUrl: signed.url,
      expiresAt: signed.expiresAt,
      assetId: asset.id,
      objectKey,
      uploadStatus: "pending",
    }),
  );
}
