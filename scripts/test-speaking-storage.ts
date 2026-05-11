import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";
import {
  createSpeakingObjectKey,
  createSpeakingSignedUpload,
  validateSpeakingAudioUpload,
  verifyMediaObjectExists,
} from "../src/lib/storage/mediaStorage";
import { getSpeakingMediaStorageStatus } from "../src/lib/storage/storageConfig";
import {
  assertSpeakingSubmissionOwner,
  createPendingSpeakingAudioAsset,
  getSpeakingSignedPlaybackForSubmission,
  markSpeakingAudioUploaded,
} from "../src/modules/speaking/speakingAudioAssets";

const prisma = new PrismaClient();

const STORAGE_ENV_KEYS = [
  "STORAGE_PROVIDER",
  "STORAGE_BUCKET",
  "STORAGE_REGION",
  "STORAGE_ENDPOINT",
  "STORAGE_ACCESS_KEY_ID",
  "STORAGE_SECRET_ACCESS_KEY",
  "S3_BUCKET",
  "S3_REGION",
  "S3_ENDPOINT",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
  "S3_PUBLIC_BASE_URL",
  "R2_BUCKET",
  "R2_ENDPOINT",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "SPEAKING_UPLOAD_MAX_MB",
  "SPEAKING_UPLOAD_ALLOWED_MIME",
  "SIGNED_UPLOAD_EXPIRES_SECONDS",
  "SIGNED_READ_EXPIRES_SECONDS",
  "MEDIA_STORAGE_SKIP_HEAD_VERIFY",
];

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function snapshotEnv() {
  return Object.fromEntries(STORAGE_ENV_KEYS.map((key) => [key, process.env[key]]));
}

function restoreEnv(snapshot: Record<string, string | undefined>) {
  for (const key of STORAGE_ENV_KEYS) {
    const value = snapshot[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

function clearStorageEnv() {
  for (const key of STORAGE_ENV_KEYS) delete process.env[key];
}

function configureMockS3() {
  process.env.STORAGE_PROVIDER = "s3";
  process.env.S3_ENDPOINT = "https://storage.example.test";
  process.env.S3_REGION = "us-east-1";
  process.env.S3_BUCKET = "ielts-speaking-test";
  process.env.S3_ACCESS_KEY_ID = "test-access-key";
  process.env.S3_SECRET_ACCESS_KEY = "test-super-secret-value";
  process.env.SPEAKING_UPLOAD_MAX_MB = "50";
  process.env.SPEAKING_UPLOAD_ALLOWED_MIME = "audio/webm,audio/mp4,audio/mpeg,audio/wav";
  process.env.SIGNED_UPLOAD_EXPIRES_SECONDS = "600";
  process.env.SIGNED_READ_EXPIRES_SECONDS = "600";
  process.env.MEDIA_STORAGE_SKIP_HEAD_VERIFY = "true";
}

function assertRouteSource() {
  const initRoute = readFileSync(join(process.cwd(), "src/app/api/speaking/audio/init-upload/route.ts"), "utf8");
  const finalizeRoute = readFileSync(join(process.cwd(), "src/app/api/speaking/audio/finalize-upload/route.ts"), "utf8");
  const readRoute = readFileSync(join(process.cwd(), "src/app/api/speaking/submissions/[submissionId]/audio-url/route.ts"), "utf8");
  assert(initRoute.includes("requireAnyRole"), "init-upload must require auth.");
  assert(initRoute.includes("assertSpeakingSubmissionOwner"), "init-upload must enforce submission ownership.");
  assert(initRoute.includes("validateSpeakingAudioUpload"), "init-upload must validate MIME and file size.");
  assert(finalizeRoute.includes("verifyMediaObjectExists"), "finalize-upload must verify object existence when possible.");
  assert(readRoute.includes("getSpeakingSignedPlaybackForSubmission"), "audio-url route must use signed playback helper.");
  assert(!initRoute.includes("S3_SECRET_ACCESS_KEY"), "route must not expose secret env names in response code.");
}

async function main() {
  const snapshot = snapshotEnv();
  const suffix = Date.now();
  const createdUserIds: string[] = [];
  let submissionId: string | null = null;
  let assetId: string | null = null;

  try {
    assertRouteSource();

    clearStorageEnv();
    process.env.SPEAKING_UPLOAD_MAX_MB = "1";
    process.env.SPEAKING_UPLOAD_ALLOWED_MIME = "audio/webm";
    const missingStatus = getSpeakingMediaStorageStatus();
    assert(!missingStatus.configured, "Missing storage must not appear configured.");
    assert(missingStatus.fallbackTextEnabled, "Speaking text fallback must remain enabled.");
    assert(!validateSpeakingAudioUpload({ mimeType: "application/pdf", fileSizeBytes: 100 }).ok, "Invalid MIME type must be rejected.");
    assert(!validateSpeakingAudioUpload({ mimeType: "audio/webm", fileSizeBytes: 2 * 1024 * 1024 }).ok, "Too-large upload must be rejected.");

    configureMockS3();
    const configuredStatus = getSpeakingMediaStorageStatus();
    assert(configuredStatus.configured, "Mock S3 config should enable signed upload/read.");
    assert(configuredStatus.allowedMimeTypes.includes("audio/webm"), "audio/webm must be allowed for Speaking.");

    const [student, otherStudent, teacher] = await Promise.all([
      prisma.user.create({ data: { email: `speaking-storage-student-${suffix}@example.test`, name: "Storage Student", role: "student" } }),
      prisma.user.create({ data: { email: `speaking-storage-other-${suffix}@example.test`, name: "Other Student", role: "student" } }),
      prisma.user.create({ data: { email: `speaking-storage-teacher-${suffix}@example.test`, name: "Storage Teacher", role: "teacher" } }),
    ]);
    createdUserIds.push(student.id, otherStudent.id, teacher.id);

    const submission = await prisma.prodSpeakingSubmission.create({
      data: {
        studentId: student.id,
        questionId: "speaking-storage-test-question",
        transcript: "This is a text fallback response retained for teacher review.",
        duration: 0,
        feedbackSummary: "Teacher review pending.",
        strengthsJson: "[]",
        weaknessesJson: "[]",
        improvementPlanJson: "[]",
        scoredBy: "teacher_pending",
        reviewStatus: "pending",
      },
    });
    submissionId = submission.id;

    const ownership = await assertSpeakingSubmissionOwner(submission.id, student.id);
    assert(ownership.ok, "Owner should be allowed to upload Speaking audio.");
    const badOwnership = await assertSpeakingSubmissionOwner(submission.id, otherStudent.id);
    assert(!badOwnership.ok && badOwnership.status === 403, "Another learner must not upload for this submission.");

    const objectKey = createSpeakingObjectKey({
      userId: student.id,
      submissionId: submission.id,
      mimeType: "audio/webm",
      filename: "answer.webm",
    });
    assert(objectKey.startsWith(`speaking/raw/${student.id}/${submission.id}/`), "Object key must use the private Speaking pattern.");

    const signedUpload = await createSpeakingSignedUpload({ objectKey, mimeType: "audio/webm" });
    assert(signedUpload.url.includes("storage.example.test"), "Signed upload should target configured S3-compatible endpoint.");
    assert(!signedUpload.url.includes("test-super-secret-value"), "Signed upload URL must not contain the secret access key.");

    const asset = await createPendingSpeakingAudioAsset({
      submissionId: submission.id,
      userId: student.id,
      objectKey,
      mimeType: "audio/webm",
      fileSizeBytes: 1024,
      durationSeconds: 12,
      signedUploadExpiresAt: signedUpload.expiresAt,
    });
    assetId = asset.id;
    assert(await verifyMediaObjectExists(objectKey), "HEAD verification should be mock-skipped in test mode.");

    const finalized = await markSpeakingAudioUploaded({ assetId: asset.id, userId: student.id, durationSeconds: 12 });
    assert(finalized.ok, "Finalize helper should store uploaded metadata.");

    const ownPlayback = await getSpeakingSignedPlaybackForSubmission({
      submissionId: submission.id,
      viewerUserId: student.id,
      viewerRole: "student",
    });
    assert(ownPlayback.ok, "Learner should access own signed playback URL.");
    assert(!ownPlayback.url.includes("test-super-secret-value"), "Signed read URL must not contain the secret access key.");

    const forbiddenPlayback = await getSpeakingSignedPlaybackForSubmission({
      submissionId: submission.id,
      viewerUserId: otherStudent.id,
      viewerRole: "student",
    });
    assert(!forbiddenPlayback.ok && forbiddenPlayback.status === 403, "Learner must not access another user's audio.");

    const teacherPlayback = await getSpeakingSignedPlaybackForSubmission({
      submissionId: submission.id,
      viewerUserId: teacher.id,
      viewerRole: "teacher",
    });
    assert(teacherPlayback.ok, "Teacher should access signed playback for review.");

    console.log("Speaking storage tests passed.");
  } finally {
    if (assetId) await prisma.prodFileAsset.deleteMany({ where: { id: assetId } });
    if (submissionId) await prisma.prodSpeakingSubmission.deleteMany({ where: { id: submissionId } });
    if (createdUserIds.length) await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    await prisma.$disconnect();
    restoreEnv(snapshot);
  }
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
