import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  AuditCheck,
  envPresent,
  loadDotEnv,
  maskedEnvStatus,
  publicSecretLeakNames,
  reportPaths,
  validateSecretStrength,
  writeJsonReport,
  writeMarkdownReport,
} from "./lib/productionAuditUtils";
import { getProductionDecisionMatrix } from "./lib/productionDecisionMatrix";

loadDotEnv();

type ConfigCategory =
  | "required_for_build"
  | "required_for_runtime"
  | "required_for_ai"
  | "required_for_tts"
  | "required_for_storage"
  | "required_for_monitoring"
  | "optional";

type VariableDefinition = {
  label: string;
  names: string[];
  category: ConfigCategory;
  learnerImpact: string;
  adminImpact: string;
  blocker: boolean;
  fallback: boolean;
};

const variables: VariableDefinition[] = [
  { label: "NODE_ENV", names: ["NODE_ENV"], category: "required_for_runtime", learnerImpact: "Runtime mode clarity", adminImpact: "Release environment clarity", blocker: false, fallback: true },
  { label: "DATABASE_URL", names: ["DATABASE_URL"], category: "required_for_build", learnerImpact: "All persisted attempts/content", adminImpact: "All admin operations", blocker: true, fallback: false },
  { label: "Auth/session secret", names: ["AUTH_SECRET", "SESSION_SECRET", "JWT_SECRET", "NEXTAUTH_SECRET"], category: "required_for_runtime", learnerImpact: "Secure login sessions", adminImpact: "Secure role guards", blocker: true, fallback: false },
  { label: "NextAuth URL", names: ["NEXTAUTH_URL"], category: "required_for_runtime", learnerImpact: "Only required if NextAuth is enabled", adminImpact: "Only required if NextAuth is enabled", blocker: false, fallback: true },
  { label: "OpenAI/AI key", names: ["OPENAI_API_KEY", "AI_PROVIDER_API_KEY"], category: "required_for_ai", learnerImpact: "Writing/Speaking AI feedback unavailable", adminImpact: "AI feedback queue remains pending", blocker: false, fallback: true },
  { label: "TTS provider key", names: ["OPENAI_API_KEY_TTS", "TTS_API_KEY", "OPENAI_API_KEY", "ELEVENLABS_API_KEY", "AZURE_SPEECH_KEY"], category: "required_for_tts", learnerImpact: "No new Listening audio generation", adminImpact: "Generate/regenerate controls show safe warning", blocker: false, fallback: true },
  { label: "Storage bucket", names: ["S3_BUCKET", "AWS_BUCKET", "AWS_S3_BUCKET", "STORAGE_BUCKET", "R2_BUCKET", "BLOB_READ_WRITE_TOKEN", "SUPABASE_URL"], category: "required_for_storage", learnerImpact: "Binary uploads disabled or local-only", adminImpact: "Storage audit warning", blocker: false, fallback: true },
  { label: "Storage endpoint/base URL", names: ["S3_ENDPOINT", "AWS_ENDPOINT_URL", "R2_ENDPOINT", "STORAGE_ENDPOINT", "NEXT_PUBLIC_STORAGE_BASE_URL", "SUPABASE_URL"], category: "required_for_storage", learnerImpact: "Object storage upload/download may be unavailable", adminImpact: "Storage setup incomplete", blocker: false, fallback: true },
  { label: "Storage access key", names: ["AWS_ACCESS_KEY_ID", "S3_ACCESS_KEY_ID", "R2_ACCESS_KEY_ID", "STORAGE_ACCESS_KEY_ID"], category: "required_for_storage", learnerImpact: "Object storage upload unavailable", adminImpact: "Storage setup incomplete", blocker: false, fallback: true },
  { label: "Storage secret key", names: ["AWS_SECRET_ACCESS_KEY", "S3_SECRET_ACCESS_KEY", "R2_SECRET_ACCESS_KEY", "STORAGE_SECRET_ACCESS_KEY"], category: "required_for_storage", learnerImpact: "Object storage upload unavailable", adminImpact: "Storage setup incomplete", blocker: false, fallback: true },
  { label: "App base URL", names: ["NEXT_PUBLIC_APP_URL", "APP_BASE_URL", "APP_URL"], category: "required_for_runtime", learnerImpact: "Absolute links may be unavailable", adminImpact: "Email/report links may be incomplete", blocker: false, fallback: true },
  { label: "Public asset URL", names: ["NEXT_PUBLIC_ASSET_BASE_URL", "ASSET_BASE_URL"], category: "optional", learnerImpact: "Local assets are used", adminImpact: "CDN not configured", blocker: false, fallback: true },
  { label: "Monitoring DSN/key", names: ["SENTRY_DSN", "NEXT_PUBLIC_SENTRY_DSN", "MONITORING_DSN", "LOGTAIL_TOKEN", "OTEL_EXPORTER_OTLP_ENDPOINT"], category: "required_for_monitoring", learnerImpact: "Runtime errors not sent to external sink", adminImpact: "Local audit logs still available", blocker: false, fallback: true },
  { label: "Email/notification config", names: ["SMTP_HOST", "RESEND_API_KEY", "SENDGRID_API_KEY"], category: "optional", learnerImpact: "Email notifications unavailable", adminImpact: "In-app notices remain", blocker: false, fallback: true },
  { label: "Rate limit config", names: ["RATE_LIMIT_REDIS_URL", "UPSTASH_REDIS_REST_URL"], category: "optional", learnerImpact: "Default app limits only", adminImpact: "External rate-limit store unavailable", blocker: false, fallback: true },
  { label: "Allowed origins", names: ["ALLOWED_ORIGINS", "CORS_ALLOWED_ORIGINS"], category: "optional", learnerImpact: "Default same-origin behavior", adminImpact: "Cross-origin integrations gated", blocker: false, fallback: true },
];

function anyPresent(names: string[]) {
  return envPresent(names);
}

function maskedPresent(names: string[]) {
  return maskedEnvStatus(names);
}

function repoUsesNextAuth() {
  try {
    const pkg = JSON.parse(readFileSync(join(process.cwd(), "package.json"), "utf8"));
    if (pkg.dependencies?.["next-auth"] || pkg.devDependencies?.["next-auth"]) return true;
  } catch {
    // Fall through to source scan.
  }
  for (const file of ["src/app/api/auth/[...nextauth]/route.ts", "src/pages/api/auth/[...nextauth].ts"]) {
    if (existsSync(join(process.cwd(), file))) return true;
  }
  return false;
}

function main() {
  const nodeEnv = process.env.NODE_ENV || "development";
  const productionLike = nodeEnv === "production" || process.env.VERCEL_ENV === "production" || process.env.PRODUCTION_READINESS_STRICT === "1";
  const decisionMatrix = getProductionDecisionMatrix();
  const authSecretValue = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || process.env.SESSION_SECRET || process.env.JWT_SECRET;
  const authSecret = validateSecretStrength(authSecretValue);
  const authSecretDetails = {
    AUTH_SECRET: validateSecretStrength(process.env.AUTH_SECRET),
    NEXTAUTH_SECRET: validateSecretStrength(process.env.NEXTAUTH_SECRET),
    SESSION_SECRET: validateSecretStrength(process.env.SESSION_SECRET),
    JWT_SECRET: validateSecretStrength(process.env.JWT_SECRET),
  };
  const nextAuthUsed = repoUsesNextAuth();
  const nextAuthSecretBlocker = nextAuthUsed && !authSecretDetails.NEXTAUTH_SECRET.strong;
  const authFallbackStrong = authSecret.strong;
  const authSecretBlocker = !authSecret.strong;
  const databasePresent = anyPresent(["DATABASE_URL"]);
  const appUrlPresent = anyPresent(["NEXT_PUBLIC_APP_URL", "APP_BASE_URL", "APP_URL", "NEXTAUTH_URL", "VERCEL_URL"]);
  const aiConfigured = anyPresent(["OPENAI_API_KEY", "AI_PROVIDER_API_KEY"]);
  const ttsConfigured = anyPresent(["OPENAI_API_KEY_TTS", "TTS_API_KEY", "OPENAI_API_KEY", "ELEVENLABS_API_KEY", "AZURE_SPEECH_KEY"]);
  const storageConfigured = anyPresent(["S3_BUCKET", "AWS_BUCKET", "AWS_S3_BUCKET", "STORAGE_BUCKET", "R2_BUCKET", "BLOB_READ_WRITE_TOKEN", "SUPABASE_URL"]);
  const monitoringConfigured = anyPresent(["SENTRY_DSN", "NEXT_PUBLIC_SENTRY_DSN", "MONITORING_DSN", "LOGTAIL_TOKEN", "OTEL_EXPORTER_OTLP_ENDPOINT"]);
  const publicSecretLeaks = publicSecretLeakNames();
  const envExampleExists = existsSync(join(process.cwd(), ".env.example"));
  const envProductionExampleExists = existsSync(join(process.cwd(), ".env.production.example"));

  const checks: AuditCheck[] = variables.map((variable) => {
    const present = anyPresent(variable.names);
    if (variable.label === "Auth/session secret") {
      return {
        name: variable.label,
        status: authSecret.strong ? "pass" : "blocked",
        message: authSecret.strong
          ? "required_for_runtime: strong auth secret configured."
          : `required_for_runtime: auth secret ${authSecret.weakReason || "is weak"}.`,
        productionBlocker: true,
        nextAction: authSecret.strong
          ? undefined
          : `Generate a strong secret with: ${authSecret.fixCommand} and set AUTH_SECRET in production.`,
        evidence: {
          category: variable.category,
          learnerImpact: variable.learnerImpact,
          adminImpact: variable.adminImpact,
          safeFallbackExists: variable.fallback,
          env: maskedPresent(variable.names),
          secretValidation: {
            present: authSecret.present,
            length: authSecret.present ? authSecret.length : 0,
            entropyBits: authSecret.entropyBits,
            strong: authSecret.strong,
            weakReason: authSecret.weakReason,
            fixCommand: authSecret.fixCommand,
            nextAuthUsed,
            nextAuthSecretRequired: nextAuthUsed,
            authSecretDetails,
          },
        },
      };
    }
    return {
      name: variable.label,
      status: present ? "pass" : variable.blocker ? "blocked" : "warning",
      message: present ? `${variable.category}: configured.` : `${variable.category}: missing.`,
      productionBlocker: variable.blocker && !present,
      nextAction: present ? undefined : `Configure one of: ${variable.names.join(", ")}`,
      evidence: {
        category: variable.category,
        learnerImpact: variable.learnerImpact,
        adminImpact: variable.adminImpact,
        safeFallbackExists: variable.fallback,
        env: maskedPresent(variable.names),
      },
    };
  });

  const blockers: string[] = [];
  const warnings: string[] = [];
  if (!databasePresent) blockers.push("DATABASE_URL is missing; persisted attempts/content cannot be production-ready.");
  if (authSecretBlocker) blockers.push(`AUTH_SECRET/NEXTAUTH_SECRET is ${authSecret.present ? "weak" : "missing"}; fix with: ${authSecret.fixCommand}`);
  if (nextAuthSecretBlocker) blockers.push(`NEXTAUTH_SECRET is required because NextAuth is detected and is ${authSecretDetails.NEXTAUTH_SECRET.present ? "weak" : "missing"}; fix with: ${authSecret.fixCommand}`);
  if ((productionLike || decisionMatrix.productionMode !== "beta") && !appUrlPresent) blockers.push("APP_URL/NEXTAUTH_URL is missing for production readiness.");
  if (publicSecretLeaks.length) blockers.push(`Potential client-side secret env leak detected: ${publicSecretLeaks.join(", ")}`);
  if (!aiConfigured) warnings.push("AI provider key missing; Writing/Speaking feedback must remain pending or teacher-reviewed.");
  if (!ttsConfigured && decisionMatrix.listeningAudioRequired) blockers.push("TTS provider config missing while LISTENING_AUDIO_REQUIRED=true.");
  if (!ttsConfigured && !decisionMatrix.listeningAudioRequired) warnings.push("TTS provider config missing; Listening audio is not required for this launch mode and audio-pending mocks must stay hidden.");
  if (!storageConfigured && decisionMatrix.speakingAudioUploadRequired) blockers.push("Object storage missing while SPEAKING_AUDIO_UPLOAD_REQUIRED=true.");
  if (!storageConfigured && !decisionMatrix.speakingAudioUploadRequired) warnings.push("Object storage missing; Speaking binary upload is intentionally disabled and text fallback remains required.");
  if (!monitoringConfigured && decisionMatrix.externalMonitoringRequired) blockers.push("External monitoring config missing while EXTERNAL_MONITORING_REQUIRED=true.");
  if (!monitoringConfigured && !decisionMatrix.externalMonitoringRequired) warnings.push("External monitoring config missing; internal audit/report monitoring is accepted by launch decision.");
  warnings.push(...decisionMatrix.productDecisionWarnings);

  const credentialBlocked = blockers.length > 0;
  const productionReady = decisionMatrix.productionMode !== "beta" && blockers.length === 0;

  const paths = reportPaths("production-readiness", "config-audit.md", "config-audit.json");
  const deploymentReadinessInfrastructureScore = envExampleExists && envProductionExampleExists && databasePresent && publicSecretLeaks.length === 0 ? 10 : 8.0;
  const summary = {
    generatedAt: new Date().toISOString(),
    nodeEnv,
    productionLike,
    productionReady,
    credentialBlocked,
    blockers,
    warnings,
    authSecret: {
      present: authSecret.present,
      length: authSecret.present ? authSecret.length : 0,
      entropyBits: authSecret.entropyBits,
      strong: authSecret.strong,
      weakReason: authSecret.weakReason,
      fixCommand: authSecret.fixCommand,
      nextAuthUsed,
      nextAuthSecretRequired: nextAuthUsed,
      authFallbackStrong,
      details: authSecretDetails,
    },
    appUrlPresent,
    aiConfigured,
    ttsConfigured,
    storageConfigured,
    monitoringConfigured,
    decisionMatrix,
    publicSecretLeaks,
    envExampleExists,
    envProductionExampleExists,
    deploymentReadinessInfrastructureScore,
    templatesReady: envExampleExists && envProductionExampleExists,
    secretsPrinted: false,
    variables: checks,
  };

  writeMarkdownReport(paths.markdown, "Production config audit", checks, [
    "## Release semantics",
    "",
    `- Production mode: ${decisionMatrix.productionMode}`,
    `- Production ready from config: ${productionReady ? "yes" : "no"}`,
    `- Credential blocked: ${credentialBlocked ? "yes" : "no"}`,
    `- Production-like mode: ${productionLike ? "yes" : "no"}`,
    `- Deployment gate/template readiness score: ${deploymentReadinessInfrastructureScore}/10`,
    `- .env.example present: ${envExampleExists ? "yes" : "no"}`,
    `- .env.production.example present: ${envProductionExampleExists ? "yes" : "no"}`,
    "",
    "## Blockers",
    "",
    ...(blockers.length ? blockers.map((item) => `- ${item}`) : ["- none"]),
    "",
    "## Warnings",
    "",
    ...(warnings.length ? warnings.map((item) => `- ${item}`) : ["- none"]),
    "",
    "## AUTH_SECRET fix",
    "",
    `Generate a strong secret with: \`${authSecret.fixCommand}\``,
    "",
    "Also supported by Auth.js/NextAuth tooling where installed: `npm exec auth secret`",
    "",
    "## Production decision matrix",
    "",
    `- PRODUCTION_MODE: ${decisionMatrix.productionMode}`,
    `- LISTENING_AUDIO_REQUIRED: ${decisionMatrix.listeningAudioRequired}`,
    `- SPEAKING_AUDIO_UPLOAD_REQUIRED: ${decisionMatrix.speakingAudioUploadRequired}`,
    `- EXTERNAL_MONITORING_REQUIRED: ${decisionMatrix.externalMonitoringRequired}`,
    `- ALLOW_NO_STRICT_MOCKS_PRODUCTION: ${decisionMatrix.allowNoStrictMocksProduction}`,
    `- REQUIRE_HUMAN_REVIEW: ${decisionMatrix.requireHumanReview}`,
    "",
    "No secret values are printed. Only present/missing/strength status is reported.",
  ]);
  writeMarkdownReport(`${paths.base}/auth-secret-check.md`, "AUTH secret production gate", [
    {
      name: "AUTH_SECRET/NEXTAUTH_SECRET strength",
      status: authSecret.strong ? "pass" : "blocked",
      message: authSecret.strong ? "Strong auth/session secret configured." : `Auth/session secret ${authSecret.weakReason || "is weak"}.`,
      productionBlocker: !authSecret.strong,
      nextAction: authSecret.strong ? "Keep secret in hosting secret manager." : `Generate with: ${authSecret.fixCommand}`,
      evidence: { present: authSecret.present, strong: authSecret.strong, entropyBits: authSecret.entropyBits, nextAuthUsed },
    },
    {
      name: "Client-side secret exposure",
      status: publicSecretLeaks.length ? "blocked" : "pass",
      message: publicSecretLeaks.length ? `Potential NEXT_PUBLIC secret variables found: ${publicSecretLeaks.join(", ")}` : "No NEXT_PUBLIC secret-like variables detected.",
      productionBlocker: publicSecretLeaks.length > 0,
      nextAction: publicSecretLeaks.length ? "Move secret-like values to server-only env names." : "Keep secret scanning in release gates.",
    },
  ]);
  writeJsonReport(paths.json, summary);
  console.log(`Production config audit written to ${paths.markdown}`);
  console.log(`productionReady=${productionReady ? "true" : "false"}; credentialBlocked=${credentialBlocked ? "true" : "false"}`);
}

main();
