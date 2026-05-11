import { publicSecretLeakNames, validateSecretStrength } from "./lib/productionAuditUtils";
import { getProductionDecisionMatrix } from "./lib/productionDecisionMatrix";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const strongSecret = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-abcdefghijklmnopqrstuvwxyz";

assert(!validateSecretStrength("replace-with-auth-secret").strong, "placeholder auth secret must be rejected");
assert(!validateSecretStrength("short-secret").strong, "short auth secret must be rejected");
assert(validateSecretStrength(strongSecret).strong, "strong random-like auth secret must pass");

assert(
  publicSecretLeakNames({ NEXT_PUBLIC_AUTH_SECRET: "abc", NEXT_PUBLIC_APP_URL: "https://example.test" }).includes("NEXT_PUBLIC_AUTH_SECRET"),
  "NEXT_PUBLIC secret-like env must be detected",
);
assert(publicSecretLeakNames({ NEXT_PUBLIC_APP_URL: "https://example.test" }).length === 0, "safe public app URL must not be flagged");

const beta = getProductionDecisionMatrix({});
assert(beta.productionMode === "beta", "default production mode must be beta and conservative");
assert(beta.listeningAudioRequired === false, "default beta mode should not require learner-ready Listening audio");
assert(beta.allowNoStrictMocksProduction === true, "default beta mode should not require learner-ready strict mocks");

const full = getProductionDecisionMatrix({
  PRODUCTION_MODE: "full",
  LISTENING_AUDIO_REQUIRED: "true",
  SPEAKING_AUDIO_UPLOAD_REQUIRED: "true",
  EXTERNAL_MONITORING_REQUIRED: "true",
  ALLOW_NO_STRICT_MOCKS_PRODUCTION: "false",
  REQUIRE_HUMAN_REVIEW: "false",
});
assert(full.productionMode === "full", "full production mode should be recognized");
assert(full.listeningAudioRequired, "full mode should require Listening audio when configured");
assert(full.speakingAudioUploadRequired, "full mode should require Speaking storage when configured");
assert(full.externalMonitoringRequired, "full mode should require monitoring when configured");
assert(!full.allowNoStrictMocksProduction, "full mode should not allow zero strict mocks when disabled");

const practiceOnly = getProductionDecisionMatrix({
  PRODUCTION_MODE: "practice-only",
  LISTENING_AUDIO_REQUIRED: "false",
  SPEAKING_AUDIO_UPLOAD_REQUIRED: "false",
  EXTERNAL_MONITORING_REQUIRED: "false",
  ALLOW_NO_STRICT_MOCKS_PRODUCTION: "true",
  REQUIRE_HUMAN_REVIEW: "false",
});
assert(practiceOnly.productionMode === "practice-only", "practice-only mode should be recognized");
assert(!practiceOnly.listeningAudioRequired, "practice-only launch may disable learner-ready Listening audio");
assert(!practiceOnly.speakingAudioUploadRequired, "practice-only launch may disable Speaking binary upload");
assert(!practiceOnly.externalMonitoringRequired, "practice-only launch may accept internal monitoring");
assert(practiceOnly.allowNoStrictMocksProduction, "practice-only launch may allow zero strict mocks if hidden");

console.log("Production config tests passed.");
