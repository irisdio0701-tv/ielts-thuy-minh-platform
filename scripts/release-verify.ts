import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { recordAuditEvent } from "../src/modules/ops/auditEvent";
import { prisma } from "../src/lib/prisma";
import { reportPaths, safeReadJson, writeJsonReport } from "./lib/productionAuditUtils";
import { getProductionDecisionMatrix } from "./lib/productionDecisionMatrix";

type CommandResult = {
  command: string;
  ok: boolean;
  durationMs: number;
  outputTail: string;
};

const commands = [
  "npm run doctor",
  "npm run audit:production-config",
  "npm run audit:no-leak",
  "npm run audit:ielts-content",
  "npm run content-qa:auto",
  "npm run content-qa:autofix",
  "npm run content-qa:retire-blocked",
  "npm run content-qa:uplift",
  "npm run content:qa:blockers",
  "npm run content:qa:auto-fix-safe",
  "npm run reading:auto-normalize",
  "npm run reading:plan:strict",
  "npm run listening:validate-existing-audio",
  "npm run listening:render-pending",
  "npm run listening:ai-audio-qa",
  "npm run listening:auto-approve-safe",
  "npm run audit:listening-production",
  "npm run audit:writing-production",
  "npm run audit:ai-feedback-production",
  "npm run audit:storage-production",
  "npm run audit:admin-workflow",
  "npm run audit:teacher-workflow",
  "npm run audit:monitoring",
  "npm run audit:performance-smoke",
  "npm run mock:validate:all",
  "npm run mock:promote:auto",
  "npm run mock:export -- --max --scope admin",
  "npm run mock:export -- --max --scope learner-preview",
  "npm run publish:all:beta -- --dry-run",
  "npm run test:mock-export",
  "npm run test:content-ai-qa",
  "npm run test:reading-auto-normalize",
  "npm run test:listening-auto-audio-qa",
  "npm run test:listening-audio-qa",
  "npm run test:mock-module-lifecycle",
  "npm run test:mock-publish",
  "npm run test:writing-speaking-review",
  "npm run test:speaking-storage",
  "npm run test:production-config",
  "npm run test:teacher-review-ui",
  "npm run test:admin-audio-readiness",
  "npm run test:content-qa",
  "npm run test:content-qa-report",
  "npm run test:content-audit-page",
  "npm run test:question-bank-search",
  "npm run test:monitoring",
  "npm test",
  "npm run typecheck",
  "npm run lint",
  "npx prisma validate",
  "npm run build",
  "npm run test:e2e",
  "npm run qa:scorecard",
];

function tail(value: string, max = 5000) {
  return value.length > max ? value.slice(value.length - max) : value;
}

function run(command: string): CommandResult {
  const started = Date.now();
  try {
    const output = execFileSync(command, {
      cwd: process.cwd(),
      encoding: "utf8",
      shell: true,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env },
    });
    return { command, ok: true, durationMs: Date.now() - started, outputTail: tail(output) };
  } catch (error: any) {
    const output = `${error?.stdout || ""}\n${error?.stderr || ""}\n${error?.message || String(error)}`;
    return { command, ok: false, durationMs: Date.now() - started, outputTail: tail(output) };
  }
}

function contentSummaryCounts() {
  let summaryMarkdown = "";
  try {
    summaryMarkdown = readFileSync(`${process.cwd()}/reports/ielts-content-qa/summary.md`, "utf8");
  } catch {
    summaryMarkdown = "";
  }
  const countFromSummary = (label: string) => {
    const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = summaryMarkdown.match(new RegExp(`(?:^|\\n)(?:-\\s*)?${escaped}:\\s*(\\d+)`, "iu"));
    return match ? Number(match[1]) : 0;
  };
  return {
    critical: countFromSummary("critical"),
    needsHumanReview: countFromSummary("needs_human_review"),
    needsRewrite: countFromSummary("needs_rewrite"),
    retire: countFromSummary("retire"),
  };
}

function deriveReleaseSemantics(localChecksPassed: boolean) {
  const decisionMatrix = getProductionDecisionMatrix();
  const doctor = safeReadJson<any>(`${process.cwd()}/reports/doctor/doctor.json`, {});
  const config = safeReadJson<any>(`${process.cwd()}/reports/production-readiness/config-audit.json`, {});
  const noLeak = safeReadJson<any>(`${process.cwd()}/reports/security/no-leak-audit.json`, {});
  const listening = safeReadJson<any>(`${process.cwd()}/reports/listening-production/listening-audit.json`, {});
  const listeningValidation = safeReadJson<any>(`${process.cwd()}/reports/listening-production/validate-existing-audio.json`, {});
  const storage = safeReadJson<any>(`${process.cwd()}/reports/storage-production/storage-audit.json`, {});
  const monitoring = safeReadJson<any>(`${process.cwd()}/reports/monitoring/event-coverage.json`, {});
  const scorecard = safeReadJson<any>(`${process.cwd()}/reports/final-scorecard/scorecard.json`, {});
  const contentBlockers = safeReadJson<any>(`${process.cwd()}/reports/ielts-content-qa/blocker-summary.json`, {});
  const contentUplift = safeReadJson<any>(`${process.cwd()}/reports/ielts-content-qa/content-qa-uplift.json`, {});
  const autoQa = safeReadJson<any>(`${process.cwd()}/reports/ielts-content-qa/auto-qa-results.json`, {});
  const mockValidation = safeReadJson<any>(`${process.cwd()}/reports/mock-generation/mock-validate-all.json`, {});
  const betaState = safeReadJson<any>(`${process.cwd()}/reports/publish-all/beta-state.json`, {});
  const content = contentSummaryCounts();
  const contentLearnerReadyGatePass = Boolean(
    contentUplift.scoreEvidence?.eligibleForContentQaScore85
    && contentUplift.after?.criticalLearnerReady === 0
    && contentUplift.after?.answerMismatchLearnerReady === 0
    && contentUplift.after?.missingAnswerKeyLearnerReady === 0
    && contentUplift.after?.copyrightRiskLearnerReady === 0
    && contentUplift.after?.officialClaimRiskLearnerReady === 0
  );

  const blockers: string[] = [];
  const warnings: string[] = [];
  const doctorChecks = Array.isArray(doctor.checks) ? doctor.checks : [];
  const gitCheck = doctorChecks.find((check: any) => check.name === "Git availability");
  const gitAvailable = Boolean(gitCheck?.evidence?.gitAvailable || String(gitCheck?.message || "").toLowerCase().includes("git version"));

  if (!localChecksPassed) blockers.push("One or more local release commands failed.");
  if (config.authSecret && !config.authSecret.strong) blockers.push("AUTH_SECRET/NEXTAUTH_SECRET is missing or weak for production.");
  if (decisionMatrix.productionMode === "beta") blockers.push("PRODUCTION_MODE=beta keeps productionReady=false by design.");
  if (decisionMatrix.productionMode !== "beta" && !config.appUrlPresent) blockers.push("APP_URL/NEXTAUTH_URL is missing for production readiness.");
  if (config.productionReady === false || config.credentialBlocked) warnings.push("Production credentials/config are incomplete; see config audit.");
  if (decisionMatrix.speakingAudioUploadRequired && storage.storageConfigured === false) blockers.push("Object storage is missing while SPEAKING_AUDIO_UPLOAD_REQUIRED=true.");
  if (!decisionMatrix.speakingAudioUploadRequired && storage.storageConfigured === false) warnings.push("Object storage is missing; Speaking binary upload is intentionally disabled and text fallback remains verified.");
  const listeningAudioBlocked = Boolean(
    decisionMatrix.listeningAudioRequired && (
      listeningValidation.listeningAudioBlocked
      || Number(listeningValidation.counts?.blocked || 0) > 0
      || Number(listeningValidation.counts?.learnerReady || listening.counts?.learnerReady || 0) === 0
      || Number(listening.counts?.blockedMockTestsDueToAudio || 0) > 0
      || Number(listening.counts?.approvedWithoutAudioUrl || 0) > 0
    )
  );
  if (listeningAudioBlocked) blockers.push("Listening audio is not fully production-ready; render/review/approve real audio before production.");
  if (!decisionMatrix.listeningAudioRequired && Number(listening.counts?.learnerReady || 0) === 0) warnings.push("Listening audio is not required for this launch mode; audio-pending mocks must remain hidden.");
  if (listening.counts && Number(listening.counts.approvedWithoutAudioUrl || 0) > 0) blockers.push("Some Listening items are approved without audioUrl.");
  if (content.critical > 0 && !contentLearnerReadyGatePass) blockers.push(`${content.critical} critical content QA items can still affect learner-ready surfaces.`);
  if (content.critical > 0 && contentLearnerReadyGatePass) warnings.push(`${content.critical} raw critical content QA rows remain quarantined from learner-ready surfaces.`);
  if (content.needsHumanReview > 0 || content.needsRewrite > 0 || content.retire > 0) warnings.push("Content QA raw bank still contains uncertain/rewrite/retire rows; automated QA converts them to auto-block/auto-retire unless deterministic evidence passes.");
  if (noLeak?.checks?.some?.((check: any) => check.productionBlocker || check.status === "blocked" || check.status === "fail")) blockers.push("No-leak audit has blocking findings.");
  if (Number(monitoring.missingCount || monitoring.missing?.length || 0) > 0) warnings.push("Observability event coverage is incomplete; see monitoring audit.");
  if (decisionMatrix.externalMonitoringRequired && !monitoring.externalSinkConfigured) blockers.push("External monitoring sink is required but not configured.");
  if (!decisionMatrix.externalMonitoringRequired && !monitoring.externalSinkConfigured) warnings.push("External monitoring sink is not configured; internal audit/report monitoring is explicitly accepted for this launch mode.");
  if (!gitAvailable) warnings.push("Git is not available in PATH. App runtime is unaffected, but dev/release diagnostics are incomplete.");

  const storageBlocked = Boolean(decisionMatrix.speakingAudioUploadRequired && (storage.storageBlocked || storage.storageConfigured === false));
  const monitoringBlocked = Boolean(Number(monitoring.missingCount || monitoring.missing?.length || 0) > 0 || (decisionMatrix.externalMonitoringRequired && !monitoring.externalSinkConfigured));
  const credentialBlocked = Boolean(config.credentialBlocked);
  const contentQaBlocked = Boolean(!contentLearnerReadyGatePass || (contentBlockers.productionBlocked && !contentLearnerReadyGatePass));
  const humanReviewBlocked = Boolean(decisionMatrix.requireHumanReview && !contentLearnerReadyGatePass && (contentQaBlocked || content.needsHumanReview > 0 || content.needsRewrite > 0 || content.retire > 0));
  const strictMockBlocked = Boolean(!decisionMatrix.allowNoStrictMocksProduction && Number(mockValidation.learnerReady || 0) < 1);
  if (strictMockBlocked) blockers.push("No learner-ready strict mock exists and ALLOW_NO_STRICT_MOCKS_PRODUCTION=false.");
  if (!strictMockBlocked && Number(mockValidation.learnerReady || 0) < 1) warnings.push("No learner-ready strict mocks exist; launch mode allows this only while staged mocks remain hidden.");
  const forcePublished = Boolean(betaState.forcePublished);
  const humanReviewSkipped = Boolean(betaState.humanReviewSkipped);
  const contentQaBypassed = Boolean(betaState.contentQaBypassed);
  const productionReady = decisionMatrix.productionMode !== "beta" && localChecksPassed && blockers.length === 0 && !credentialBlocked && !storageBlocked && !humanReviewBlocked && !monitoringBlocked && !listeningAudioBlocked && !contentQaBypassed && !strictMockBlocked;
  const betaReady = localChecksPassed && !noLeak?.checks?.some?.((check: any) => check.productionBlocker || check.status === "blocked" || check.status === "fail");

  return {
    localChecksPassed,
    productionMode: decisionMatrix.productionMode,
    productionReady,
    betaReady,
    credentialBlocked,
    storageBlocked,
    monitoringBlocked,
    humanReviewBlocked,
    contentQaBlocked,
    listeningAudioBlocked,
    audioApprovalBlocked: listeningAudioBlocked,
    strictMockBlocked,
    forcePublished,
    humanReviewSkipped,
    contentQaBypassed,
    learnerReadyStrictMockCount: Number(mockValidation.learnerReady || 0),
    strictMockBlockedCount: Number(mockValidation.blocked || 0),
    previousNeedsHumanReviewCount: Number(autoQa.counts?.previousNeedsHumanReview || content.needsHumanReview || 0),
    remainingLearnerReadyNeedsHumanReviewCount: Number(autoQa.counts?.remainingLearnerReadyNeedsHumanReview ?? contentUplift.after?.needsHumanReviewLearnerReady ?? 0),
    gitAvailable,
    decisionMatrix,
    blockers,
    warnings,
    scorecard: scorecard.entries || [],
    reportsGenerated: [
      "reports/doctor/doctor.json",
      "reports/production-readiness/config-audit.json",
      "reports/production-readiness/auth-secret-check.md",
      "reports/security/no-leak-audit.json",
      "reports/ielts-content-qa/question-audit.json",
      "reports/ielts-content-qa/blocker-summary.json",
      "reports/ielts-content-qa/auto-qa-results.json",
      "reports/ielts-content-qa/no-human-review-final.md",
      "reports/ielts-content-qa/auto-blocked-content.csv",
      "reports/ielts-content-qa/auto-retired-content.csv",
      "reports/ielts-content-qa/content-qa-uplift.json",
      "reports/ielts-content-qa/learner-ready-blocklist.json",
      "reports/listening-production/listening-audit.json",
      "reports/listening-production/validate-existing-audio.json",
      "reports/listening-production/tts-render-result.json",
      "reports/listening-production/ai-audio-qa-results.json",
      "reports/listening-production/auto-approved-audio.json",
      "reports/ai-feedback-production/ai-feedback-audit.json",
      "reports/storage-production/storage-audit.json",
      "reports/monitoring/event-coverage.json",
      "reports/monitoring/external-sink-audit.json",
      "reports/performance/performance-smoke.json",
      "reports/final-scorecard/scorecard.json",
      "reports/final-scorecard/evidence-map.json",
      "reports/final-scorecard/score-caps.md",
      "reports/mock-generation/mock-validate-all.json",
      "reports/mock-generation/auto-promotion.json",
      "reports/mock-generation/learner-ready-mocks.csv",
      "reports/mock-generation/blocked-mocks.csv",
      "reports/writing-production/writing-audit.json",
      "reports/admin-workflow/admin-workflow-audit.json",
      "reports/teacher-workflow/teacher-workflow-audit.json",
      "reports/e2e/summary.md",
      "reports/mock-generation/exports/admin/mock-test-001.json",
      "reports/mock-generation/exports/learner-preview/mock-test-001.json",
      forcePublished ? "reports/publish-all/apply-result.json" : "reports/publish-all/dry-run.json",
    ],
    reportLinks: {
      doctor: "reports/doctor/doctor.json",
      productionConfig: "reports/production-readiness/config-audit.json",
      noLeak: "reports/security/no-leak-audit.json",
      contentQa: "reports/ielts-content-qa/content-qa-uplift.json",
      autoQa: "reports/ielts-content-qa/auto-qa-results.json",
      noHumanReviewFinal: "reports/ielts-content-qa/no-human-review-final.md",
      listening: "reports/listening-production/listening-audit.json",
      listeningAiAudioQa: "reports/listening-production/ai-audio-qa-results.json",
      storage: "reports/storage-production/storage-audit.json",
      monitoring: "reports/monitoring/event-coverage.json",
      performance: "reports/performance/performance-smoke.json",
      scorecard: "reports/final-scorecard/scorecard.json",
      evidenceMap: "reports/final-scorecard/evidence-map.json",
      e2e: "reports/e2e/summary.md",
      mockExportAdmin: "reports/mock-generation/exports/admin/mock-test-001.json",
      mockExportLearnerPreview: "reports/mock-generation/exports/learner-preview/mock-test-001.json",
      mockValidation: "reports/mock-generation/mock-validate-all.json",
      mockPromotion: "reports/mock-generation/auto-promotion.json",
    },
  };
}

async function safeAudit(eventType: string, status: "started" | "completed" | "failed", metadata: Record<string, unknown>) {
  try {
    await recordAuditEvent({
      eventType,
      actorUserId: "release-verify",
      actorRole: "admin",
      entityType: "release",
      entityId: "release-verification",
      status,
      metadata,
    });
  } catch {
    // Release reports remain authoritative if DB logging is unavailable.
  }
}

async function main() {
  await safeAudit("release_verify_started", "started", { commandCount: commands.length });
  const results: CommandResult[] = [];
  for (const command of commands) {
    console.log(`--- ${command} ---`);
    const result = run(command);
    results.push(result);
    console.log(result.outputTail);
    if (!result.ok) break;
  }
  const localChecksPassed = results.every((result) => result.ok) && results.length === commands.length;
  const semantics = deriveReleaseSemantics(localChecksPassed);
  const paths = reportPaths("release", "final-release-report.md", "final-release-report.json");
  const failedCommands = results.filter((result) => !result.ok);
  const markdown = [
    "# Final release verification",
    "",
    `Generated: ${new Date().toISOString()}`,
    "",
    "## Release semantics",
    "",
    `- ok: ${localChecksPassed ? "true" : "false"} (local command success only)`,
    `- localChecksPassed: ${semantics.localChecksPassed ? "true" : "false"}`,
    `- productionMode: ${semantics.productionMode}`,
    `- productionReady: ${semantics.productionReady ? "true" : "false"}`,
    `- betaReady: ${semantics.betaReady ? "true" : "false"}`,
    `- credentialBlocked: ${semantics.credentialBlocked ? "true" : "false"}`,
    `- storageBlocked: ${semantics.storageBlocked ? "true" : "false"}`,
    `- monitoringBlocked: ${semantics.monitoringBlocked ? "true" : "false"}`,
    `- humanReviewBlocked: ${semantics.humanReviewBlocked ? "true" : "false"}`,
    `- contentQaBlocked: ${semantics.contentQaBlocked ? "true" : "false"}`,
    `- listeningAudioBlocked: ${semantics.listeningAudioBlocked ? "true" : "false"}`,
    `- strictMockBlocked: ${semantics.strictMockBlocked ? "true" : "false"}`,
    `- forcePublished: ${semantics.forcePublished ? "true" : "false"}`,
    `- humanReviewSkipped: ${semantics.humanReviewSkipped ? "true" : "false"}`,
    `- contentQaBypassed: ${semantics.contentQaBypassed ? "true" : "false"}`,
    `- gitAvailable: ${semantics.gitAvailable ? "true" : "false"}`,
    `- learnerReadyStrictMockCount: ${semantics.learnerReadyStrictMockCount}`,
    `- strictMockBlockedCount: ${semantics.strictMockBlockedCount}`,
    `- previousNeedsHumanReviewCount: ${semantics.previousNeedsHumanReviewCount}`,
    `- remainingLearnerReadyNeedsHumanReviewCount: ${semantics.remainingLearnerReadyNeedsHumanReviewCount}`,
    "",
    "## Blockers",
    "",
    ...(semantics.blockers.length ? semantics.blockers.map((item) => `- ${item}`) : ["- none"]),
    "",
    "## Warnings",
    "",
    ...(semantics.warnings.length ? semantics.warnings.map((item) => `- ${item}`) : ["- none"]),
    "",
    "## Report links",
    "",
    ...Object.entries(semantics.reportLinks).map(([name, path]) => `- ${name}: ${path}`),
    "",
    "## Production decision matrix",
    "",
    `- PRODUCTION_MODE: ${semantics.decisionMatrix.productionMode}`,
    `- LISTENING_AUDIO_REQUIRED: ${semantics.decisionMatrix.listeningAudioRequired}`,
    `- SPEAKING_AUDIO_UPLOAD_REQUIRED: ${semantics.decisionMatrix.speakingAudioUploadRequired}`,
    `- EXTERNAL_MONITORING_REQUIRED: ${semantics.decisionMatrix.externalMonitoringRequired}`,
    `- ALLOW_NO_STRICT_MOCKS_PRODUCTION: ${semantics.decisionMatrix.allowNoStrictMocksProduction}`,
    `- REQUIRE_HUMAN_REVIEW: ${semantics.decisionMatrix.requireHumanReview}`,
    "",
    "## Commands",
    "",
    ...results.map((result) => `- ${result.ok ? "PASS" : "FAIL"} ${result.command} (${result.durationMs} ms)`),
    "",
    "## Notes",
    "",
    "- Secrets are never printed by release verification.",
    "- ok/localChecksPassed only means local commands passed; productionReady remains false when credentials or human content QA are blocking.",
    "- Report links are written to final-release-report.json for scorecard evidence tracing.",
  ].join("\n");
  const json = {
    generatedAt: new Date().toISOString(),
    ok: localChecksPassed,
    localChecksPassed: semantics.localChecksPassed,
    productionMode: semantics.productionMode,
    decisionMatrix: semantics.decisionMatrix,
    productionReady: semantics.productionReady,
    betaReady: semantics.betaReady,
    credentialBlocked: semantics.credentialBlocked,
    storageBlocked: semantics.storageBlocked,
    monitoringBlocked: semantics.monitoringBlocked,
    humanReviewBlocked: semantics.humanReviewBlocked,
    contentQaBlocked: semantics.contentQaBlocked,
    listeningAudioBlocked: semantics.listeningAudioBlocked,
    audioApprovalBlocked: semantics.listeningAudioBlocked,
    strictMockBlocked: semantics.strictMockBlocked,
    forcePublished: semantics.forcePublished,
    humanReviewSkipped: semantics.humanReviewSkipped,
    contentQaBypassed: semantics.contentQaBypassed,
    gitAvailable: semantics.gitAvailable,
    learnerReadyStrictMockCount: semantics.learnerReadyStrictMockCount,
    strictMockBlockedCount: semantics.strictMockBlockedCount,
    previousNeedsHumanReviewCount: semantics.previousNeedsHumanReviewCount,
    remainingLearnerReadyNeedsHumanReviewCount: semantics.remainingLearnerReadyNeedsHumanReviewCount,
    blockers: semantics.blockers,
    warnings: semantics.warnings,
    failedCommands,
    reportsGenerated: semantics.reportsGenerated,
    reportLinks: semantics.reportLinks,
    finalScorecard: semantics.scorecard,
    results,
  };
  writeJsonReport(paths.json, json);
  writeFileSync(paths.markdown, `${markdown}\n`, "utf8");
  await safeAudit("release_verify_completed", localChecksPassed ? "completed" : "failed", {
    localChecksPassed,
    productionReady: semantics.productionReady,
    betaReady: semantics.betaReady,
    blockers: semantics.blockers,
    warnings: semantics.warnings,
    commands: results.map((result) => ({ command: result.command, ok: result.ok, durationMs: result.durationMs })),
  });
  await safeAudit("release_verification_completed", localChecksPassed ? "completed" : "failed", { localChecksPassed });
  await prisma.$disconnect();
  console.log(`Release verification written to ${paths.markdown}`);
  if (!localChecksPassed) process.exit(1);
}

main().catch(async (error) => {
  console.error(error);
  await safeAudit("release_verify_completed", "failed", { error: error instanceof Error ? error.message : String(error) });
  await prisma.$disconnect();
  process.exit(1);
});

