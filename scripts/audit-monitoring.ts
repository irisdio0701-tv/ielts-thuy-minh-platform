import { writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { AuditCheck, loadDotEnv, reportPaths, writeJsonReport, writeMarkdownReport } from "./lib/productionAuditUtils";
import { getProductionDecisionMatrix } from "./lib/productionDecisionMatrix";

loadDotEnv();

const eventExpectations = [
  { eventType: "content_import_started", aliases: ["import_started"] },
  { eventType: "content_import_completed", aliases: ["import_completed"] },
  { eventType: "content_import_failed", aliases: ["import_failed"] },
  { eventType: "content_audit_started", aliases: ["content_qa_audit_started"] },
  { eventType: "content_audit_completed", aliases: ["content_qa_audit_completed"] },
  { eventType: "content_audit_failed", aliases: ["content_qa_audit_failed"] },
  { eventType: "attempt_started", aliases: [] },
  { eventType: "draft_saved", aliases: [] },
  { eventType: "attempt_submitted", aliases: [] },
  { eventType: "scoring_completed", aliases: [] },
  { eventType: "scoring_failed", aliases: [] },
  { eventType: "mock_started", aliases: [] },
  { eventType: "mock_module_started", aliases: ["module_started"] },
  { eventType: "mock_module_submitted", aliases: ["module_submitted"] },
  { eventType: "final_review_unlocked", aliases: [] },
  { eventType: "audio_generation_requested", aliases: [] },
  { eventType: "audio_generation_succeeded", aliases: [] },
  { eventType: "audio_generation_failed", aliases: [] },
  { eventType: "audio_approved", aliases: [] },
  { eventType: "audio_rejected", aliases: [] },
  { eventType: "teacher_feedback_saved", aliases: [] },
  { eventType: "teacher_marked_reviewed", aliases: [] },
  { eventType: "publish_requested", aliases: [] },
  { eventType: "publish_blocked", aliases: [] },
  { eventType: "publish_succeeded", aliases: [] },
  { eventType: "mock_export_started", aliases: [] },
  { eventType: "mock_export_completed", aliases: [] },
  { eventType: "mock_export_failed", aliases: [] },
  { eventType: "release_verify_started", aliases: ["release_verification_started"] },
  { eventType: "release_verify_completed", aliases: ["release_verification_completed"] },
  { eventType: "qa_scorecard_generated", aliases: [] },
];

const files = [
  "src/modules/ops/auditEvent.ts",
  "src/modules/reading/readingAttemptPersistence.ts",
  "src/modules/mock-test/mockTestSessionDb.ts",
  "src/modules/listening/listeningAudioQa.ts",
  "src/modules/review/teacherReviewDb.ts",
  "src/modules/mock-test/mockTestComposerDb.ts",
  "scripts/audit-ielts-content.ts",
  "scripts/import-chat-uploaded-ielts-packs.cjs",
  "scripts/import_ielts_listening_pack_v1.ts",
  "scripts/export-mock-tests.ts",
  "scripts/release-verify.ts",
  "scripts/qa-scorecard.ts",
];

function read(path: string) {
  try {
    return readFileSync(join(process.cwd(), path), "utf8");
  } catch {
    return "";
  }
}

function main() {
  const decisionMatrix = getProductionDecisionMatrix();
  const fileContents = files.map((path) => ({ path, text: read(path) }));
  const corpus = fileContents.map((item) => item.text).join("\n");
  const coverage = eventExpectations.map((expectation) => {
    const matches = [expectation.eventType, ...expectation.aliases].filter((eventName) => corpus.includes(eventName));
    return {
      eventType: expectation.eventType,
      aliases: expectation.aliases,
      covered: matches.length > 0,
      coveredBy: matches,
      files: fileContents.filter((item) => matches.some((eventName) => item.text.includes(eventName))).map((item) => item.path),
    };
  });
  const missing = coverage.filter((event) => !event.covered);
  const highRiskEventTypes = new Set(["attempt_submitted", "scoring_failed", "mock_module_submitted", "audio_generation_failed", "audio_approved", "audio_rejected", "teacher_feedback_saved", "publish_blocked", "mock_export_failed", "release_verify_completed"]);
  const highRiskMissing = missing.filter((event) => highRiskEventTypes.has(event.eventType));
  const recordAuditEventDetected = corpus.includes("recordAuditEvent");
  const externalSinkConfigured = Boolean(process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN || process.env.MONITORING_DSN || process.env.OTEL_EXPORTER_OTLP_ENDPOINT || process.env.LOGTAIL_TOKEN);
  const externalSinkRequired = decisionMatrix.externalMonitoringRequired;
  const monitoringBlocked = highRiskMissing.length > 0 || (externalSinkRequired && !externalSinkConfigured);
  const sensitiveLoggingRisk = corpus.includes("OPENAI_API_KEY") && corpus.includes("payloadJson") && corpus.includes("process.env.OPENAI_API_KEY");

  const checks: AuditCheck[] = [
    {
      name: "Audit helper",
      status: recordAuditEventDetected ? "pass" : "blocked",
      message: recordAuditEventDetected ? "recordAuditEvent usage detected." : "recordAuditEvent usage missing.",
      productionBlocker: !recordAuditEventDetected,
    },
    {
      name: "Required event coverage",
      status: missing.length ? "warning" : "pass",
      message: `${coverage.length - missing.length}/${coverage.length} required event types are covered by code strings or aliases.`,
      productionBlocker: false,
      nextAction: missing.length ? "Wire the missing events into the relevant service flows or document why they are not applicable." : undefined,
      evidence: { missing: missing.map((event) => event.eventType) },
    },
    {
      name: "High-risk event coverage",
      status: highRiskMissing.length ? "warning" : "pass",
      message: highRiskMissing.length ? `Missing high-risk events: ${highRiskMissing.map((event) => event.eventType).join(", ")}` : "All high-risk release/attempt/audio/review events are covered.",
      productionBlocker: false,
    },
    {
      name: "External monitoring sink",
      status: externalSinkConfigured ? "pass" : externalSinkRequired ? "blocked" : "warning",
      message: externalSinkConfigured ? "External monitoring configuration is present." : externalSinkRequired ? "External monitoring DSN/key missing while EXTERNAL_MONITORING_REQUIRED=true." : "External monitoring DSN/key missing; internal audit/report monitoring is accepted for this launch mode.",
      productionBlocker: externalSinkRequired && !externalSinkConfigured,
    },
    {
      name: "Secret logging risk",
      status: sensitiveLoggingRisk ? "warning" : "pass",
      message: sensitiveLoggingRisk ? "Potential secret logging pattern should be reviewed." : "No direct secret logging pattern detected in monitored files.",
      productionBlocker: false,
    },
  ];

  const paths = reportPaths("monitoring", "summary.md", "event-coverage.json");
  writeMarkdownReport(paths.markdown, "Monitoring and audit event coverage", checks, [
    "## Covered events",
    "",
    ...coverage.filter((event) => event.covered).map((event) => `- ${event.eventType}: ${event.coveredBy.join(", ")}`),
    "",
    "## Missing event types",
    "",
    ...(missing.length ? missing.map((event) => `- ${event.eventType}`) : ["- none"]),
  ]);
  writeJsonReport(paths.json, {
    generatedAt: new Date().toISOString(),
    totalRequired: coverage.length,
    coveredCount: coverage.filter((event) => event.covered).length,
    missingCount: missing.length,
    coverage,
    missing,
    highRiskMissing,
    externalSinkConfigured,
    externalSinkRequired,
    monitoringBlocked,
    decisionMatrix,
  });
  writeJsonReport(join(paths.base, "external-sink-audit.json"), {
    generatedAt: new Date().toISOString(),
    provider: process.env.MONITORING_PROVIDER || (process.env.SENTRY_DSN ? "sentry" : process.env.OTEL_EXPORTER_OTLP_ENDPOINT ? "otel" : "none"),
    externalSinkConfigured,
    externalSinkRequired,
    monitoringBlocked,
    acceptedInternalOnly: !externalSinkRequired && !externalSinkConfigured,
    secretValuesPrinted: false,
    decisionMatrix,
  });
  writeFileSync(
    join(paths.base, "missing-events.md"),
    [
      "# Missing monitoring events",
      "",
      `Generated: ${new Date().toISOString()}`,
      "",
      ...(missing.length ? missing.map((event) => `- ${event.eventType}`) : ["- none"]),
      "",
      "Logging failures must not break learner submit; missing external sinks should remain warnings until production credentials are configured.",
    ].join("\n") + "\n",
    "utf8",
  );
  console.log(`Monitoring audit written to ${paths.markdown}`);
}

main();
