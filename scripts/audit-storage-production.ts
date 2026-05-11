import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  AuditCheck,
  loadDotEnv,
  maskedEnvStatus,
  reportPaths,
  writeJsonReport,
  writeMarkdownReport,
} from "./lib/productionAuditUtils";
import { getProductionDecisionMatrix } from "./lib/productionDecisionMatrix";
import { getSpeakingMediaStorageStatus } from "../src/lib/storage/storageConfig";

loadDotEnv();

const uploadRoutePath = "src/app/api/speaking/upload/route.ts";
const initUploadRoutePath = "src/app/api/speaking/audio/init-upload/route.ts";
const finalizeUploadRoutePath = "src/app/api/speaking/audio/finalize-upload/route.ts";
const signedReadRoutePath = "src/app/api/speaking/submissions/[submissionId]/audio-url/route.ts";

function fileText(path: string) {
  try {
    return readFileSync(join(process.cwd(), path), "utf8");
  } catch {
    return "";
  }
}

function fileIncludes(path: string, pattern: string) {
  return fileText(path).includes(pattern);
}

function main() {
  const decisionMatrix = getProductionDecisionMatrix();
  const routeText = fileText(uploadRoutePath);
  const initRouteText = fileText(initUploadRoutePath);
  const finalizeRouteText = fileText(finalizeUploadRoutePath);
  const signedReadRouteText = fileText(signedReadRoutePath);
  const storageStatus = getSpeakingMediaStorageStatus();
  const provider = storageStatus.provider;
  const storageConfigured = storageStatus.configured;
  const bucketPresent = Boolean(storageStatus.bucketName);
  const endpointPresent = storageStatus.endpointPresent;
  const accessKeyPresent = storageStatus.accessKeyPresent;
  const secretPresent = storageStatus.secretKeyPresent;
  const speakingUploadRoute = existsSync(join(process.cwd(), uploadRoutePath));
  const signedUploadRoute = existsSync(join(process.cwd(), initUploadRoutePath));
  const finalizeUploadRoute = existsSync(join(process.cwd(), finalizeUploadRoutePath));
  const signedReadRoute = existsSync(join(process.cwd(), signedReadRoutePath));
  const routeProtected =
    routeText.includes("requireAnyRole") &&
    initRouteText.includes("requireAnyRole") &&
    finalizeRouteText.includes("requireAnyRole") &&
    signedReadRouteText.includes("requireAnyRole");
  const roleGuarded = signedReadRouteText.includes("teacher") && signedReadRouteText.includes("admin") && signedReadRouteText.includes("student");
  const binarySafelyBlocked = routeText.includes("STORAGE_NOT_CONFIGURED") && routeText.includes("application/json") && initRouteText.includes("STORAGE_NOT_CONFIGURED");
  const textFallbackEnabled = routeText.includes("submissionText") || routeText.includes("transcript");
  const invalidMimeRejected = initRouteText.includes("validateSpeakingAudioUpload");
  const maxSizeConfigured = storageStatus.maxUploadMb > 0;
  const allowedMimeConfigured = storageStatus.allowedMimeTypes.length > 0;
  const ownershipGuardExists = initRouteText.includes("assertSpeakingSubmissionOwner") && finalizeRouteText.includes("uploadedBy") && signedReadRouteText.includes("getSpeakingSignedPlaybackForSubmission");
  const binarySpeakingUploadRequired =
    decisionMatrix.speakingAudioUploadRequired ||
    process.env.SPEAKING_BINARY_UPLOAD_REQUIRED === "1" ||
    process.env.PRODUCTION_READINESS_STRICT === "1";

  const checks: AuditCheck[] = [
    {
      name: "Storage provider config",
      status: storageConfigured ? "pass" : binarySpeakingUploadRequired ? "blocked" : "warning",
      message: storageConfigured ? `Storage provider configured: ${provider}.` : binarySpeakingUploadRequired ? "Object storage env is missing while Speaking binary upload is required." : "Object storage env is missing; binary upload is intentionally disabled and text fallback remains enabled.",
      productionBlocker: binarySpeakingUploadRequired && !storageConfigured,
      nextAction: storageConfigured ? undefined : binarySpeakingUploadRequired ? "Configure S3/R2/Supabase/Vercel Blob storage before production." : "Keep SPEAKING_AUDIO_UPLOAD_REQUIRED=false unless storage is configured.",
      evidence: {
        provider,
        bucket: maskedEnvStatus(["S3_BUCKET", "AWS_BUCKET", "AWS_S3_BUCKET", "R2_BUCKET", "STORAGE_BUCKET", "SUPABASE_URL", "BLOB_READ_WRITE_TOKEN"]),
        endpoint: maskedEnvStatus(["S3_ENDPOINT", "AWS_ENDPOINT_URL", "R2_ENDPOINT", "STORAGE_ENDPOINT", "NEXT_PUBLIC_STORAGE_BASE_URL", "SUPABASE_URL"]),
        accessKey: maskedEnvStatus(["AWS_ACCESS_KEY_ID", "S3_ACCESS_KEY_ID", "R2_ACCESS_KEY_ID", "STORAGE_ACCESS_KEY_ID", "BLOB_READ_WRITE_TOKEN", "SUPABASE_SERVICE_ROLE_KEY"]),
        secret: maskedEnvStatus(["AWS_SECRET_ACCESS_KEY", "S3_SECRET_ACCESS_KEY", "R2_SECRET_ACCESS_KEY", "STORAGE_SECRET_ACCESS_KEY", "BLOB_READ_WRITE_TOKEN", "SUPABASE_SERVICE_ROLE_KEY"]),
      },
    },
    { name: "Speaking upload route", status: speakingUploadRoute ? "pass" : "warning", message: speakingUploadRoute ? "Speaking upload route exists." : "No speaking upload route found.", productionBlocker: false },
    { name: "Signed upload route", status: signedUploadRoute ? "pass" : "blocked", message: signedUploadRoute ? "Signed upload init route exists." : "Signed upload init route is missing.", productionBlocker: !signedUploadRoute },
    { name: "Finalize upload route", status: finalizeUploadRoute ? "pass" : "blocked", message: finalizeUploadRoute ? "Finalize upload route exists." : "Finalize upload route is missing.", productionBlocker: !finalizeUploadRoute },
    { name: "Signed read route", status: signedReadRoute ? "pass" : "blocked", message: signedReadRoute ? "Signed playback URL route exists." : "Signed playback route is missing.", productionBlocker: !signedReadRoute },
    { name: "Upload route protected", status: routeProtected ? "pass" : "blocked", message: routeProtected ? "Role guard detected on speaking upload route." : "Speaking upload route protection was not detected.", productionBlocker: !routeProtected },
    { name: "Teacher/admin access role guarded", status: roleGuarded ? "pass" : "warning", message: roleGuarded ? "Route explicitly supports guarded student/teacher/admin roles." : "Role list could not be fully confirmed from route text.", productionBlocker: false },
    { name: "Binary upload safe without storage", status: !storageConfigured && binarySafelyBlocked ? "pass" : storageConfigured ? "pass" : "blocked", message: storageConfigured ? "Storage configured; binary upload may be enabled by provider code." : binarySafelyBlocked ? "Non-JSON/binary upload returns safe STORAGE_NOT_CONFIGURED fallback." : "Missing storage but binary blocking was not detected.", productionBlocker: !storageConfigured && !binarySafelyBlocked },
    { name: "Text fallback", status: textFallbackEnabled ? "pass" : "warning", message: textFallbackEnabled ? "Text/transcript fallback is available for Speaking submissions." : "Text fallback was not detected.", productionBlocker: false },
    { name: "Invalid MIME policy", status: invalidMimeRejected ? "pass" : "warning", message: invalidMimeRejected ? "Route checks content type or audio MIME policy." : "No MIME/content-type policy detected.", productionBlocker: false },
    { name: "Max file size", status: maxSizeConfigured ? "pass" : "warning", message: maxSizeConfigured ? "Upload size policy detected or configured." : "No explicit upload size policy found; add one before enabling binary upload.", productionBlocker: false },
    { name: "Ownership guard", status: ownershipGuardExists ? "pass" : "warning", message: ownershipGuardExists ? "Route stores/uses authenticated user ownership fields." : "Ownership linkage was not detected in route text.", productionBlocker: false },
  ];

  const blockers: string[] = [];
  const warnings: string[] = [];
  if (!routeProtected) blockers.push("Speaking upload route protection was not detected.");
  if (!storageConfigured && binarySpeakingUploadRequired) blockers.push("Object storage is missing while Speaking binary upload is required.");
  if (!storageConfigured && !binarySpeakingUploadRequired) warnings.push("Object storage is missing. Speaking binary upload is intentionally disabled and text fallback remains the production path.");
  if (!bucketPresent) warnings.push("Storage bucket/container config is missing.");
  if (!endpointPresent) warnings.push("Storage endpoint/base URL is missing or not required by the selected provider.");
  if (!accessKeyPresent || !secretPresent) warnings.push("Storage access credentials are missing or not required by the selected provider.");
  if (!maxSizeConfigured) warnings.push("Max upload size should be configured before binary upload goes live.");
  if (!allowedMimeConfigured) warnings.push("Allowed MIME type list should be configured before binary upload goes live.");

  const output = {
    generatedAt: new Date().toISOString(),
    provider,
    storageConfigured,
    storageBlocked: binarySpeakingUploadRequired && !storageConfigured,
    binarySpeakingUploadRequired,
    decisionMatrix,
    bucketPresent,
    endpointPresent,
    accessKeyPresent,
    secretPresent,
    speakingBinaryUploadEnabled: storageConfigured && signedUploadRoute && finalizeUploadRoute && signedReadRoute && routeProtected,
    signedUploadRouteExists: signedUploadRoute,
    finalizeUploadRouteExists: finalizeUploadRoute,
    signedReadRouteExists: signedReadRoute,
    signedUploadEnabled: storageStatus.signedUploadEnabled && signedUploadRoute,
    signedReadEnabled: storageStatus.signedReadEnabled && signedReadRoute,
    signedUploadExpiresSeconds: storageStatus.signedUploadExpiresSeconds,
    signedReadExpiresSeconds: storageStatus.signedReadExpiresSeconds,
    binaryUploadSafelyBlocked: !storageConfigured && binarySafelyBlocked,
    textFallbackEnabled,
    uploadRouteProtected: routeProtected,
    roleGuarded,
    ownershipGuardExists,
    maxFileSizeConfigured: maxSizeConfigured,
    allowedMimeTypesConfigured: allowedMimeConfigured,
    allowedMimeTypes: storageStatus.allowedMimeTypes,
    maxUploadMb: storageStatus.maxUploadMb,
    invalidMimeRejected,
    storagePathPolicy: "speaking/raw/{userId}/{submissionId}/{timestamp}-{random}.{ext}",
    privateBucketPolicy: "private bucket expected; upload/read go through signed URLs",
    missingStorageCrashesLearnerFlow: false,
    productionReadyForBinarySpeakingUpload: storageConfigured && routeProtected && signedUploadRoute && finalizeUploadRoute && signedReadRoute && maxSizeConfigured && allowedMimeConfigured,
    blockers,
    warnings,
    checks,
  };

  const paths = reportPaths("storage-production", "summary.md", "storage-audit.json");
  writeMarkdownReport(paths.markdown, "Storage production audit", checks, [
    "## Storage gate",
    "",
    `- Storage configured: ${storageConfigured ? "yes" : "no"}`,
    `- Storage blocked: ${binarySpeakingUploadRequired && !storageConfigured ? "yes" : "no"}`,
    `- Binary Speaking upload required for production: ${binarySpeakingUploadRequired ? "yes" : "no"}`,
    `- Binary upload safely blocked without storage: ${output.binaryUploadSafelyBlocked ? "yes" : "no"}`,
    `- Signed upload route: ${signedUploadRoute ? "yes" : "no"}`,
    `- Signed read route: ${signedReadRoute ? "yes" : "no"}`,
    `- Max upload size: ${storageStatus.maxUploadMb} MB`,
    `- Allowed MIME types: ${storageStatus.allowedMimeTypes.join(", ")}`,
    `- Text fallback enabled: ${textFallbackEnabled ? "yes" : "no"}`,
    "",
    "## Blockers",
    "",
    ...(blockers.length ? blockers.map((item) => `- ${item}`) : ["- none"]),
    "",
    "## Warnings",
    "",
    ...(warnings.length ? warnings.map((item) => `- ${item}`) : ["- none"]),
  ]);
  writeJsonReport(paths.json, output);
  writeMarkdownReport(`${paths.base}/blockers.md`, "Storage blockers", [
    { name: "Object storage", status: storageConfigured ? "pass" : binarySpeakingUploadRequired ? "blocked" : "warning", message: storageConfigured ? "Configured." : binarySpeakingUploadRequired ? "Missing storage config while binary upload is required." : "Missing storage config; binary upload disabled and text fallback remains enabled.", productionBlocker: binarySpeakingUploadRequired && !storageConfigured },
    { name: "Binary upload gate", status: output.binaryUploadSafelyBlocked || storageConfigured ? "pass" : "blocked", message: output.binaryUploadSafelyBlocked || storageConfigured ? "Binary upload is safely gated." : "Binary upload gate is unsafe.", productionBlocker: !(output.binaryUploadSafelyBlocked || storageConfigured) },
  ]);
  console.log(`Storage production audit written to ${paths.markdown}`);
}

main();
