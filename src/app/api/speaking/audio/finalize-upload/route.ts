import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { verifyMediaObjectExists } from "@/lib/storage/mediaStorage";
import { prisma } from "@/lib/prisma";
import { recordAuditEvent } from "@/modules/ops/auditEvent";
import { markSpeakingAudioUploaded, parseSpeakingAudioAssetMetadata } from "@/modules/speaking/speakingAudioAssets";

async function audit(input: Parameters<typeof recordAuditEvent>[0]) {
  try {
    await recordAuditEvent(input);
  } catch {
    // Do not fail critical learner upload completion if audit logging is down.
  }
}

export async function POST(request: Request) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const assetId = typeof body.assetId === "string" ? body.assetId.trim() : "";
  const durationSeconds = typeof body.durationSeconds === "number" && Number.isFinite(body.durationSeconds) ? body.durationSeconds : null;
  const checksum = typeof body.checksum === "string" ? body.checksum.trim() : null;

  if (!assetId) {
    return NextResponse.json(fail("ASSET_ID_REQUIRED", "assetId is required to finalize Speaking audio upload."), { status: 400 });
  }

  const asset = await prisma.prodFileAsset.findUnique({ where: { id: assetId } });
  const metadata = parseSpeakingAudioAssetMetadata(asset?.metadataJson);
  if (!asset || !metadata) {
    return NextResponse.json(fail("SPEAKING_AUDIO_ASSET_NOT_FOUND", "Speaking audio asset was not found."), { status: 404 });
  }
  if (asset.uploadedBy !== auth.userId) {
    return NextResponse.json(fail("SPEAKING_AUDIO_ASSET_FORBIDDEN", "You can only finalize your own Speaking audio upload."), { status: 403 });
  }

  const exists = await verifyMediaObjectExists(asset.storagePath);
  if (!exists) {
    await audit({
      eventType: "speaking_audio_upload_finalize_failed",
      actorUserId: auth.userId,
      actorRole: auth.role,
      entityType: "speaking_audio_asset",
      entityId: assetId,
      status: "failed",
      metadata: { reason: "object_missing", submissionId: metadata.submissionId },
    });
    return NextResponse.json(fail("AUDIO_OBJECT_NOT_FOUND", "Uploaded audio object could not be verified in storage."), { status: 400 });
  }

  const result = await markSpeakingAudioUploaded({
    assetId,
    userId: auth.userId,
    durationSeconds,
    checksum,
  });
  if (!result.ok) {
    return NextResponse.json(fail(result.code, result.message), { status: result.status });
  }

  await audit({
    eventType: "speaking_audio_uploaded",
    actorUserId: auth.userId,
    actorRole: auth.role,
    entityType: "speaking_audio_asset",
    entityId: assetId,
    status: "uploaded",
    metadata: { submissionId: result.metadata.submissionId, transcriptStatus: result.metadata.transcriptStatus },
  });

  return NextResponse.json(
    ok({
      assetId,
      submissionId: result.metadata.submissionId,
      uploadStatus: result.metadata.uploadStatus,
      transcriptStatus: result.metadata.transcriptStatus,
      feedbackStatus: result.metadata.feedbackStatus,
    }),
  );
}
