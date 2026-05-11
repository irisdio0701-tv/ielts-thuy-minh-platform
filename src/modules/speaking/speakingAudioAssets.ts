import { prisma } from "@/lib/prisma";
import {
  createSpeakingSignedRead,
  enqueueSpeakingAiFeedback,
  enqueueSpeakingTranscription,
} from "@/lib/storage/mediaStorage";
import { getSpeakingMediaStorageStatus } from "@/lib/storage/storageConfig";

export const SPEAKING_AUDIO_ASSET_TYPE = "speaking_audio";
export const SPEAKING_AUDIO_URL_PREFIX = "media-asset:";

export type SpeakingAudioAssetMetadata = {
  kind: "speaking_audio_asset";
  submissionId: string;
  userId: string;
  uploadStatus: "pending" | "uploaded" | "failed" | "blocked_storage_missing";
  transcriptStatus: "none" | "pending" | "ready" | "failed";
  feedbackStatus: string;
  storageProvider: string;
  bucket: string | null;
  durationSeconds?: number | null;
  uploadedAt?: string;
  signedUploadExpiresAt?: string;
  providerMigrationReady: true;
  transcriptionQueue?: Record<string, unknown>;
  aiFeedbackQueue?: Record<string, unknown>;
  [key: string]: unknown;
};

function parseObject(value: string | null | undefined): Record<string, unknown> {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function parseSpeakingAudioAssetMetadata(value: string | null | undefined): SpeakingAudioAssetMetadata | null {
  const parsed = parseObject(value);
  if (parsed.kind !== "speaking_audio_asset") return null;
  if (typeof parsed.submissionId !== "string" || typeof parsed.userId !== "string") return null;
  return parsed as SpeakingAudioAssetMetadata;
}

export async function assertSpeakingSubmissionOwner(submissionId: string, userId: string) {
  const submission = await prisma.prodSpeakingSubmission.findUnique({
    where: { id: submissionId },
    select: { id: true, studentId: true, duration: true, audioUrl: true },
  });
  if (!submission) {
    return { ok: false as const, status: 404, code: "SPEAKING_SUBMISSION_NOT_FOUND", message: "Speaking submission was not found." };
  }
  if (submission.studentId !== userId) {
    return { ok: false as const, status: 403, code: "SPEAKING_SUBMISSION_FORBIDDEN", message: "You can only upload audio for your own Speaking submission." };
  }
  return { ok: true as const, submission };
}

export async function createPendingSpeakingAudioAsset(input: {
  submissionId: string;
  userId: string;
  objectKey: string;
  mimeType: string;
  fileSizeBytes: number;
  durationSeconds?: number | null;
  signedUploadExpiresAt?: string;
}) {
  const status = getSpeakingMediaStorageStatus();
  const metadata: SpeakingAudioAssetMetadata = {
    kind: "speaking_audio_asset",
    submissionId: input.submissionId,
    userId: input.userId,
    uploadStatus: "pending",
    transcriptStatus: "none",
    feedbackStatus: "pending_teacher_review",
    storageProvider: status.provider,
    bucket: status.bucketName,
    durationSeconds: input.durationSeconds ?? null,
    signedUploadExpiresAt: input.signedUploadExpiresAt,
    providerMigrationReady: true,
  };

  return prisma.prodFileAsset.create({
    data: {
      assetType: SPEAKING_AUDIO_ASSET_TYPE,
      storagePath: input.objectKey,
      publicUrl: null,
      mimeType: input.mimeType,
      sizeBytes: Math.round(input.fileSizeBytes),
      uploadedBy: input.userId,
      visibility: "private",
      metadataJson: JSON.stringify(metadata),
    },
  });
}

export async function markSpeakingAudioUploaded(input: {
  assetId: string;
  userId: string;
  durationSeconds?: number | null;
  checksum?: string | null;
}) {
  const asset = await prisma.prodFileAsset.findUnique({ where: { id: input.assetId } });
  if (!asset || asset.assetType !== SPEAKING_AUDIO_ASSET_TYPE) {
    return { ok: false as const, status: 404, code: "SPEAKING_AUDIO_ASSET_NOT_FOUND", message: "Speaking audio asset was not found." };
  }
  if (asset.uploadedBy !== input.userId) {
    return { ok: false as const, status: 403, code: "SPEAKING_AUDIO_ASSET_FORBIDDEN", message: "You can only finalize your own Speaking audio upload." };
  }
  const metadata = parseSpeakingAudioAssetMetadata(asset.metadataJson);
  if (!metadata) {
    return { ok: false as const, status: 409, code: "SPEAKING_AUDIO_METADATA_INVALID", message: "Speaking audio metadata is invalid." };
  }
  const ownership = await assertSpeakingSubmissionOwner(metadata.submissionId, input.userId);
  if (!ownership.ok) return ownership;

  const transcriptionQueue = await enqueueSpeakingTranscription(asset.id);
  const aiFeedbackQueue = await enqueueSpeakingAiFeedback(metadata.submissionId);
  const transcriptStatus = transcriptionQueue.queued ? "pending" : "none";
  const nextMetadata: SpeakingAudioAssetMetadata = {
    ...metadata,
    uploadStatus: "uploaded",
    transcriptStatus,
    feedbackStatus: "pending_teacher_review",
    durationSeconds: input.durationSeconds ?? metadata.durationSeconds ?? null,
    uploadedAt: new Date().toISOString(),
    transcriptionQueue,
    aiFeedbackQueue,
  };

  const [updatedAsset, submission] = await prisma.$transaction([
    prisma.prodFileAsset.update({
      where: { id: asset.id },
      data: {
        checksum: input.checksum || asset.checksum,
        metadataJson: JSON.stringify(nextMetadata),
      },
    }),
    prisma.prodSpeakingSubmission.update({
      where: { id: metadata.submissionId },
      data: {
        audioUrl: `${SPEAKING_AUDIO_URL_PREFIX}${asset.id}`,
        duration:
          typeof input.durationSeconds === "number" && Number.isFinite(input.durationSeconds)
            ? Math.max(0, Math.round(input.durationSeconds))
            : ownership.submission.duration,
        reviewStatus: "pending",
      },
    }),
  ]);

  return { ok: true as const, asset: updatedAsset, submission, metadata: nextMetadata };
}

async function getAssetFromSubmission(submission: { id: string; studentId: string; audioUrl: string | null }) {
  if (submission.audioUrl?.startsWith(SPEAKING_AUDIO_URL_PREFIX)) {
    const assetId = submission.audioUrl.slice(SPEAKING_AUDIO_URL_PREFIX.length);
    return prisma.prodFileAsset.findUnique({ where: { id: assetId } });
  }

  const recentAssets = await prisma.prodFileAsset.findMany({
    where: {
      assetType: SPEAKING_AUDIO_ASSET_TYPE,
      uploadedBy: submission.studentId,
      visibility: "private",
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return recentAssets.find((asset) => parseSpeakingAudioAssetMetadata(asset.metadataJson)?.submissionId === submission.id) ?? null;
}

export async function getSpeakingSignedPlaybackForSubmission(input: {
  submissionId: string;
  viewerUserId: string;
  viewerRole: string;
  allowLegacyUrl?: boolean;
}) {
  const submission = await prisma.prodSpeakingSubmission.findUnique({
    where: { id: input.submissionId },
    select: { id: true, studentId: true, audioUrl: true },
  });
  if (!submission) return { ok: false as const, status: 404, code: "SPEAKING_SUBMISSION_NOT_FOUND", message: "Speaking submission was not found." };

  const privileged = ["teacher", "admin", "super_admin"].includes(input.viewerRole);
  if (submission.studentId !== input.viewerUserId && !privileged) {
    return { ok: false as const, status: 403, code: "SPEAKING_AUDIO_FORBIDDEN", message: "You do not have access to this Speaking audio." };
  }

  const asset = await getAssetFromSubmission(submission);
  if (!asset && input.allowLegacyUrl && submission.audioUrl && !submission.audioUrl.startsWith(SPEAKING_AUDIO_URL_PREFIX)) {
    return {
      ok: true as const,
      legacy: true,
      url: submission.audioUrl,
      asset: null,
      metadata: null,
      expiresAt: null,
    };
  }
  if (!asset) {
    return { ok: false as const, status: 404, code: "SPEAKING_AUDIO_NOT_FOUND", message: "No uploaded Speaking audio is available for this submission." };
  }

  const metadata = parseSpeakingAudioAssetMetadata(asset.metadataJson);
  if (metadata?.uploadStatus !== "uploaded") {
    return { ok: false as const, status: 409, code: "SPEAKING_AUDIO_NOT_UPLOADED", message: "Speaking audio upload has not been finalized yet." };
  }

  let signed: Awaited<ReturnType<typeof createSpeakingSignedRead>>;
  try {
    signed = await createSpeakingSignedRead(asset.storagePath);
  } catch {
    return { ok: false as const, status: 503, code: "STORAGE_NOT_CONFIGURED", message: "Audio storage is not configured for signed playback yet." };
  }
  return {
    ok: true as const,
    legacy: false,
    url: signed.url,
    expiresAt: signed.expiresAt,
    asset,
    metadata,
  };
}
