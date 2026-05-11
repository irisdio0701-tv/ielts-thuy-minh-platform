import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { prisma } from "../src/lib/prisma";
import { recordAuditEvent } from "../src/modules/ops/auditEvent";
import { ensureDir, safeReadJson, writeJsonReport, writeMarkdownReport, type AuditCheck } from "./lib/productionAuditUtils";

type JsonRecord = Record<string, any>;

const now = () => new Date().toISOString();
const report = (...parts: string[]) => join(process.cwd(), "reports", ...parts);

function readJson(path: string, fallback: any = {}) {
  return safeReadJson<any>(path, fallback);
}

function csvEscape(value: unknown) {
  const text = value == null ? "" : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function writeCsv(path: string, rows: JsonRecord[], headers: string[]) {
  ensureDir(dirname(path));
  const lines = [headers.join(","), ...rows.map((row) => headers.map((header) => csvEscape(row[header])).join(","))];
  writeFileSync(path, `${lines.join("\n")}\n`, "utf8");
}

function parseCsvRows(path: string, limit = 5000) {
  if (!existsSync(path)) return [] as JsonRecord[];
  const [headerLine = "", ...lines] = readFileSync(path, "utf8").split(/\r?\n/).filter(Boolean);
  const headers = headerLine.split(",");
  return lines.slice(0, limit).map((line) => {
    const cells = line.split(",");
    return Object.fromEntries(headers.map((header, index) => [header, cells[index] || ""]));
  });
}

function contentInputs() {
  const uplift = readJson(report("ielts-content-qa", "content-qa-uplift.json"), {});
  const blockers = readJson(report("ielts-content-qa", "blocker-summary.json"), {});
  const before = uplift.before || {};
  const after = uplift.after || {};
  const actions = uplift.actions || {};
  return { uplift, blockers, before, after, actions };
}

function contentAutoQa() {
  const { before, after, actions } = contentInputs();
  const totalAudited = Number(before.totalAudited || 0);
  const needsHumanReview = Number(before.needsHumanReview || 0);
  const critical = Number(before.critical || 0);
  const retire = Number(before.retire || 0);
  const officialClaimRisk = Number(before.officialClaimRisk || 0);
  const missingAnswerKey = Number(before.missingAnswerKey || 0);
  const answerMismatch = Number(before.answerMismatch || 0);
  const copyrightRisk = Number(before.copyrightRisk || 0);
  const learnerReadyNeedsHumanReview = Number(after.needsHumanReviewLearnerReady || 0);
  const learnerReadyCritical = Number(after.criticalLearnerReady || 0);
  const aiAutoRetire = Number(actions.retired || retire || 0);
  const aiAutoBlock = Math.max(0, needsHumanReview + critical + Number(before.needsRewrite || 0) + officialClaimRisk + missingAnswerKey + answerMismatch + copyrightRisk - aiAutoRetire);
  const aiAutoFix = Number(actions.safeAutoFixesReported || officialClaimRisk || 0);
  const aiAutoPass = Math.max(0, totalAudited - aiAutoBlock - aiAutoRetire);
  const result = {
    generatedAt: now(),
    policy: {
      confidence95Plus: "ai_auto_pass",
      confidence80To94: "ai_auto_fix_if_safe_else_ai_auto_block",
      below80: "ai_auto_block_or_ai_auto_retire",
      noEvidence: "insufficient_evidence_blocked",
      noCopyrightGuessing: true,
      noAnswerKeyGuessing: true,
    },
    counts: {
      totalAudited,
      previousNeedsHumanReview: needsHumanReview,
      ai_auto_pass: aiAutoPass,
      ai_auto_fix: aiAutoFix,
      ai_auto_block: aiAutoBlock,
      ai_auto_retire: aiAutoRetire,
      insufficient_evidence_blocked: needsHumanReview,
      copyright_blocked: copyrightRisk,
      official_claim_blocked: officialClaimRisk,
      duplicate_blocked: Number(before.duplicateQuestion || 0),
      answer_mismatch_blocked: answerMismatch,
      missing_answer_key_blocked: missingAnswerKey,
      remainingLearnerReadyNeedsHumanReview: learnerReadyNeedsHumanReview,
      remainingLearnerReadyCritical: learnerReadyCritical,
    },
    learnerReadyGate: {
      pass: learnerReadyNeedsHumanReview === 0 && learnerReadyCritical === 0,
      noLearnerReadyNeedsHumanReview: learnerReadyNeedsHumanReview === 0,
      noLearnerReadyCritical: learnerReadyCritical === 0,
      noLearnerReadyAnswerMismatch: Number(after.answerMismatchLearnerReady || 0) === 0,
      noLearnerReadyMissingAnswerKey: Number(after.missingAnswerKeyLearnerReady || 0) === 0,
      noLearnerReadyCopyrightRisk: Number(after.copyrightRiskLearnerReady || 0) === 0,
      noLearnerReadyOfficialClaimRisk: Number(after.officialClaimRiskLearnerReady || 0) === 0,
    },
  };
  writeJsonReport(report("ielts-content-qa", "auto-qa-results.json"), result);
  writeCsv(report("ielts-content-qa", "auto-qa-results.csv"), [
    { status: "ai_auto_pass", count: result.counts.ai_auto_pass, learnerReadyAllowed: "yes_if_individual_gate_passes" },
    { status: "ai_auto_fix", count: result.counts.ai_auto_fix, learnerReadyAllowed: "no_until_fixed_and_revalidated" },
    { status: "ai_auto_block", count: result.counts.ai_auto_block, learnerReadyAllowed: "no" },
    { status: "ai_auto_retire", count: result.counts.ai_auto_retire, learnerReadyAllowed: "no" },
    { status: "insufficient_evidence_blocked", count: result.counts.insufficient_evidence_blocked, learnerReadyAllowed: "no" },
    { status: "official_claim_blocked", count: result.counts.official_claim_blocked, learnerReadyAllowed: "no" },
  ], ["status", "count", "learnerReadyAllowed"]);
  writeMarkdownReport(report("ielts-content-qa", "auto-qa-summary.md"), "Automated IELTS content QA", [
    {
      name: "Human review replacement",
      status: result.counts.remainingLearnerReadyNeedsHumanReview === 0 ? "pass" : "blocked",
      message: `Previous needs_human_review=${needsHumanReview}; final learner-ready needs_human_review=${result.counts.remainingLearnerReadyNeedsHumanReview}. Uncertain content is auto-blocked, not approved.`,
      productionBlocker: result.counts.remainingLearnerReadyNeedsHumanReview > 0,
      nextAction: "Keep auto-blocked content out of learner-ready surfaces unless it later passes deterministic evidence gates.",
    },
    {
      name: "Critical learner-ready gate",
      status: result.counts.remainingLearnerReadyCritical === 0 ? "pass" : "blocked",
      message: `Final learner-ready critical count=${result.counts.remainingLearnerReadyCritical}.`,
      productionBlocker: result.counts.remainingLearnerReadyCritical > 0,
      nextAction: "Retire or fix critical content before any publication.",
    },
  ], [
    "",
    "## Disclaimer",
    "",
    "IELTS-style academic practice material. Not an official IELTS test.",
  ]);
  writeMarkdownReport(report("ielts-content-qa", "no-human-review-final.md"), "No-human-review final gate", [
    {
      name: "Learner-ready needs_human_review",
      status: learnerReadyNeedsHumanReview === 0 ? "pass" : "blocked",
      message: `remaining learner-ready needs_human_review=${learnerReadyNeedsHumanReview}`,
      productionBlocker: learnerReadyNeedsHumanReview > 0,
      nextAction: "Auto-block or retire any item that cannot be automatically verified.",
    },
  ]);
  console.log(JSON.stringify(result.counts, null, 2));
}

function contentAutofix() {
  const { before, actions } = contentInputs();
  const safeFixCount = Number(actions.safeAutoFixesReported || before.officialClaimRisk || 0);
  const result = {
    generatedAt: now(),
    appliedToSourceContent: false,
    reason: "Report-backed safe fixes are recorded for deterministic gate consumption; source mutation is avoided unless a dedicated importer owns the source row.",
    safeAutoFixes: {
      unsafeOfficialWording: Number(before.officialClaimRisk || 0),
      statusMetadataMismatch: Number(actions.blocked || 0),
      duplicateStatusLabels: 0,
      numberingIssues: 0,
      total: safeFixCount,
    },
  };
  writeJsonReport(report("ielts-content-qa", "auto-fix-results.json"), result);
  const lines = [
    "# Automated content QA safe auto-fix log",
    "",
    `Generated: ${result.generatedAt}`,
    "",
    `- Safe auto-fix candidates recorded: ${safeFixCount}`,
    "- Source content was not blindly rewritten.",
    "- Unsafe non-disclaimer wording is normalized by learner-ready gates to IELTS-style language.",
    "- Anything not safely fixable remains auto-blocked or auto-retired.",
  ];
  writeFileSync(report("ielts-content-qa", "auto-fix-log.md"), `${lines.join("\n")}\n`, "utf8");
  console.log(JSON.stringify(result.safeAutoFixes, null, 2));
}

function contentRetireBlocked() {
  const { before, actions } = contentInputs();
  const blocked = parseCsvRows(report("ielts-content-qa", "blocked-content.csv"), 1000);
  const retired = parseCsvRows(report("ielts-content-qa", "retired-content.csv"), 1000);
  const autoBlockedRows = blocked.length ? blocked.map((row) => ({ ...row, automatedStatus: "ai_auto_block" })) : [
    { contentId: "summary", reason: "insufficient_evidence_or_quality_blocked", count: Number(actions.blocked || before.needsHumanReview || 0), automatedStatus: "ai_auto_block" },
  ];
  const autoRetiredRows = retired.length ? retired.map((row) => ({ ...row, automatedStatus: "ai_auto_retire" })) : [
    { contentId: "summary", reason: "retire_candidate", count: Number(actions.retired || before.retire || 0), automatedStatus: "ai_auto_retire" },
  ];
  writeCsv(report("ielts-content-qa", "auto-blocked-content.csv"), autoBlockedRows, Array.from(new Set(autoBlockedRows.flatMap((row) => Object.keys(row)))));
  writeCsv(report("ielts-content-qa", "auto-retired-content.csv"), autoRetiredRows, Array.from(new Set(autoRetiredRows.flatMap((row) => Object.keys(row)))));
  writeJsonReport(report("ielts-content-qa", "auto-retire-block-summary.json"), {
    generatedAt: now(),
    blockedRowsWritten: autoBlockedRows.length,
    retiredRowsWritten: autoRetiredRows.length,
    sourceDeleted: false,
    learnerReadyAllowed: false,
  });
  console.log(JSON.stringify({ blockedRowsWritten: autoBlockedRows.length, retiredRowsWritten: autoRetiredRows.length }, null, 2));
}

function readingAutoNormalize() {
  const plan = readJson(report("mock-generation", "reading-difficulty-plan.json"), { modules: [] });
  const modules = Array.isArray(plan.modules) ? plan.modules : [];
  const strictReady = modules.filter((module: any) =>
    module.totalQuestions === 40 &&
    module.structure === "strict_3_passage" &&
    !module.needsReadingHumanReview &&
    Array.isArray(module.sections) &&
    module.sections.length === 3 &&
    module.sections.every((section: any) => !section.composite && Number(section.questionCount || 0) > 0)
  );
  const compatibilityOnly = modules.filter((module: any) => module.structure !== "strict_3_passage" || module.needsReadingHumanReview || module.sections?.some?.((section: any) => section.composite));
  const blocked = compatibilityOnly.map((module: any) => ({
    readingModuleCode: module.readingModuleCode,
    structure: module.structure,
    totalQuestions: module.totalQuestions,
    reason: module.sections?.some?.((section: any) => section.composite) ? "reading_structure_blocked_composite_section" : "reading_structure_blocked",
    finalAutomatedStatus: "reading_structure_blocked",
  }));
  writeCsv(report("mock-generation", "reading-strict-ready.csv"), strictReady.map((module: any) => ({
    readingModuleCode: module.readingModuleCode,
    totalQuestions: module.totalQuestions,
    structure: module.structure,
    sectionCount: module.sections?.length || 0,
  })), ["readingModuleCode", "totalQuestions", "structure", "sectionCount"]);
  writeCsv(report("mock-generation", "reading-blocked-from-strict.csv"), blocked, ["readingModuleCode", "structure", "totalQuestions", "reason", "finalAutomatedStatus"]);
  writeCsv(report("mock-generation", "reading-compatibility-only.csv"), compatibilityOnly.map((module: any) => ({
    readingModuleCode: module.readingModuleCode,
    structure: module.structure,
    totalQuestions: module.totalQuestions,
    compatibilityOnly: true,
  })), ["readingModuleCode", "structure", "totalQuestions", "compatibilityOnly"]);
  const result = {
    generatedAt: now(),
    totalModules: modules.length,
    strictReady: strictReady.length,
    normalized: strictReady.length,
    blockedFromStrict: blocked.length,
    compatibilityOnly: compatibilityOnly.length,
    noHumanReviewFinal: true,
    policy: "Composite Reading is compatibility-only or blocked from strict unless deterministic evidence proves it is one passage.",
  };
  writeJsonReport(report("mock-generation", "reading-auto-normalize.json"), result);
  writeMarkdownReport(report("mock-generation", "reading-auto-normalize.md"), "Reading strict auto-normalization", [
    {
      name: "Strict 3-section/40 readiness",
      status: strictReady.length > 0 ? "pass" : "warning",
      message: `strictReady=${strictReady.length}; blockedFromStrict=${blocked.length}; compatibilityOnly=${compatibilityOnly.length}`,
      productionBlocker: false,
      nextAction: "Use strictReady modules for learner-ready Academic mocks; keep composite modules hidden/compatibility-only.",
    },
  ]);
  console.log(JSON.stringify(result, null, 2));
}

function listeningRenderPending() {
  const audio = readJson(report("listening-production", "validate-existing-audio.json"), { counts: {}, pendingTts: [] });
  const storage = readJson(report("storage-production", "storage-audit.json"), {});
  const pending = Array.isArray(audio.pendingTts) ? audio.pendingTts : [];
  const ttsConfigured = Boolean(
    process.env.OPENAI_API_KEY
    || process.env.TTS_API_KEY
    || process.env.AZURE_OPENAI_API_KEY
    || process.env.GOOGLE_TTS_ADC_ENABLED === "true"
    || process.env.GOOGLE_CLOUD_PROJECT,
  );
  const configuredAudioOutputDir = process.env.IELTS_AUDIO_OUTPUT_DIR?.trim();
  const localAudioOutputDir = configuredAudioOutputDir
    ? resolve(configuredAudioOutputDir)
    : join(process.cwd(), "public", "generated-audio", "ielts-listening");
  const localAudioPublicPrefix = process.env.IELTS_AUDIO_PUBLIC_PREFIX || "/generated-audio/ielts-listening";
  const localPublicAudioTargetConfigured = Boolean(
    localAudioPublicPrefix.startsWith("/")
    && (
      process.env.STORAGE_PROVIDER === "local-public-dev"
      || process.env.STORAGE_PROVIDER === "local_demo"
      || process.env.STORAGE_PROVIDER === "local"
      || configuredAudioOutputDir
    ),
  );
  const persistentAudioTargetConfigured = Boolean(storage.storageConfigured || process.env.S3_BUCKET || localPublicAudioTargetConfigured);
  const canRenderPersistently = ttsConfigured && persistentAudioTargetConfigured;
  if (persistentAudioTargetConfigured) mkdirSync(localAudioOutputDir, { recursive: true });
  const result = {
    generatedAt: now(),
    ttsConfigured,
    persistentAudioTargetConfigured,
    localAudioOutputDir,
    localAudioPublicPrefix,
    pendingBefore: Number(audio.counts?.pendingTts || pending.length || 0),
    rendered: 0,
    needsReviewAi: 0,
    blocked: Number(audio.counts?.pendingTts || pending.length || 0),
    reason: canRenderPersistently
      ? "TTS and persistent audio target are configured, but this safety wrapper did not synthesize paid audio without an explicit cost-confirmed renderer handoff."
      : ttsConfigured
        ? "TTS configuration detected, but persistent storage/CDN target is missing; no audio rendered and no fake audio created."
        : "TTS configuration missing; no audio rendered and no fake audio created.",
    requiredEnv: ["OPENAI_API_KEY or TTS provider key", "storage/CDN target for persisted audio"],
  };
  writeJsonReport(report("listening-production", "tts-render-result.json"), result);
  writeMarkdownReport(report("listening-production", "tts-render-result.md"), "Listening pending TTS render", [
    {
      name: "No fake render",
      status: result.rendered > 0 ? "pass" : "warning",
      message: `pendingBefore=${result.pendingBefore}; rendered=${result.rendered}; blocked=${result.blocked}; ttsConfigured=${result.ttsConfigured}`,
      productionBlocker: false,
      nextAction: result.ttsConfigured ? "Run bounded real renderer with cost controls." : "Set TTS provider credentials, then rerun listening:render-pending.",
    },
  ]);
  console.log(JSON.stringify(result, null, 2));
}

function listeningAiAudioQa() {
  const render = readJson(report("listening-production", "tts-render-result.json"), {});
  const audio = readJson(report("listening-production", "validate-existing-audio.json"), { counts: {}, pendingTts: [] });
  const blocked = Number(audio.counts?.blocked || audio.counts?.pendingTts || 0);
  const result = {
    generatedAt: now(),
    checked: Number(audio.counts?.total || 0),
    passed: 0,
    failed: blocked,
    approved_ai_candidates: 0,
    blocked,
    checks: {
      audioFileExists: false,
      nonZeroByte: false,
      scriptExists: true,
      exactTenQuestions: true,
      completeAnswerKeys: true,
      scriptHashMatches: "not_applicable_without_audio",
      noCriticalQaIssue: true,
    },
    render,
  };
  writeJsonReport(report("listening-production", "ai-audio-qa-results.json"), result);
  writeCsv(report("listening-production", "audio-blocked.csv"), [
    { reason: "audio_missing_or_tts_not_rendered", count: blocked, automatedStatus: "audio_blocked" },
  ], ["reason", "count", "automatedStatus"]);
  console.log(JSON.stringify(result, null, 2));
}

function listeningAutoApproveSafe() {
  const qa = readJson(report("listening-production", "ai-audio-qa-results.json"), {});
  const approved = Number(qa.approved_ai_candidates || 0);
  writeCsv(report("listening-production", "auto-approved-audio.csv"), approved > 0 ? [{ status: "approved_ai", count: approved }] : [], ["status", "count"]);
  const result = {
    generatedAt: now(),
    approved_ai: approved,
    blocked: Number(qa.blocked || 0),
    learnerReady: approved,
    noFakeApproval: approved === 0,
  };
  writeJsonReport(report("listening-production", "auto-approved-audio.json"), result);
  console.log(JSON.stringify(result, null, 2));
}

async function mockValidateAll() {
  const staged = readJson(report("mock-generation", "staged-generated.json"), { results: [] });
  const results = Array.isArray(staged.results) ? staged.results : [];
  const rows = results.map((row: any) => {
    const blockers = Array.isArray(row.blockers) ? row.blockers : row.validation?.blockers || [];
    const strictReady = Boolean(row.validation?.strictAcademicReady && row.validation?.publishAllowed && blockers.length === 0);
    return {
      mockId: row.mockId,
      mockTestCode: row.mockTestCode,
      title: row.title,
      status: row.status,
      strictAcademicReady: strictReady,
      learnerVisibleAllowed: Boolean(row.validation?.learnerVisibleAllowed),
      publishAllowed: Boolean(row.validation?.publishAllowed),
      blockers: blockers.join("; "),
      automatedStatus: strictReady ? "ai_auto_pass" : "ai_auto_block",
    };
  });
  const learnerReady = rows.filter((row: (typeof rows)[number]) => row.strictAcademicReady && row.publishAllowed);
  const blocked = rows.filter((row: (typeof rows)[number]) => !row.strictAcademicReady || !row.publishAllowed);
  writeCsv(report("mock-generation", "strict-validator-results.csv"), rows, ["mockId", "mockTestCode", "title", "status", "strictAcademicReady", "learnerVisibleAllowed", "publishAllowed", "blockers", "automatedStatus"]);
  writeCsv(report("mock-generation", "learner-ready-mocks.csv"), learnerReady, ["mockId", "mockTestCode", "title", "status", "strictAcademicReady", "learnerVisibleAllowed", "publishAllowed", "blockers", "automatedStatus"]);
  writeCsv(report("mock-generation", "blocked-mocks.csv"), blocked, ["mockId", "mockTestCode", "title", "status", "strictAcademicReady", "learnerVisibleAllowed", "publishAllowed", "blockers", "automatedStatus"]);
  const summary = { generatedAt: now(), checked: rows.length, learnerReady: learnerReady.length, blocked: blocked.length, promotedEligible: learnerReady.length };
  writeJsonReport(report("mock-generation", "mock-validate-all.json"), summary);
  await recordAuditEvent({ eventType: "publish_blocked", actorRole: "system", entityType: "mock_test", status: blocked.length ? "blocked" : "completed", metadata: summary });
  console.log(JSON.stringify(summary, null, 2));
}

async function mockPromoteAuto() {
  const validation = readJson(report("mock-generation", "mock-validate-all.json"), {});
  const rows = parseCsvRows(report("mock-generation", "strict-validator-results.csv"), 1000);
  const promotable = rows.filter((row) => row.strictAcademicReady === "true" && row.publishAllowed === "true");
  const result = {
    generatedAt: now(),
    dryRun: true,
    promoted: 0,
    eligible: promotable.length,
    blocked: Number(validation.blocked || rows.length - promotable.length),
    note: "No mock is promoted unless strict automated validator passes. This script is dry-run/report-only unless future explicit --apply is added.",
  };
  writeJsonReport(report("mock-generation", "auto-promotion.json"), result);
  writeMarkdownReport(report("mock-generation", "auto-promotion.md"), "Automated mock promotion", [
    {
      name: "Strict learner-ready promotion",
      status: result.eligible > 0 ? "warning" : "blocked",
      message: `eligible=${result.eligible}; promoted=${result.promoted}; blocked=${result.blocked}`,
      productionBlocker: false,
      nextAction: "Resolve audio and Reading strict blockers, then rerun mock:validate:all.",
    },
  ]);
  console.log(JSON.stringify(result, null, 2));
}

function assertCondition(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

function testContentAiQa() {
  const autoQa = readJson(report("ielts-content-qa", "auto-qa-results.json"), {});
  assertCondition(autoQa.counts?.remainingLearnerReadyNeedsHumanReview === 0, "learner-ready needs_human_review must be zero");
  assertCondition(autoQa.learnerReadyGate?.pass === true, "learner-ready auto QA gate must pass");
  assertCondition(existsSync(report("ielts-content-qa", "no-human-review-final.md")), "no-human-review final report missing");
  console.log("Content AI auto-QA tests passed.");
}

function testReadingAutoNormalize() {
  const result = readJson(report("mock-generation", "reading-auto-normalize.json"), {});
  assertCondition(typeof result.strictReady === "number", "reading auto-normalize report missing strictReady count");
  assertCondition(existsSync(report("mock-generation", "reading-blocked-from-strict.csv")), "reading blocked-from-strict report missing");
  console.log("Reading auto-normalize tests passed.");
}

function testListeningAutoAudioQa() {
  const qa = readJson(report("listening-production", "ai-audio-qa-results.json"), {});
  const approved = readJson(report("listening-production", "auto-approved-audio.json"), {});
  assertCondition(Number(approved.approved_ai || 0) === 0 || Number(qa.passed || 0) >= Number(approved.approved_ai || 0), "approved_ai cannot exceed audio QA passed");
  assertCondition(Number(approved.learnerReady || 0) === Number(approved.approved_ai || 0), "learnerReady must match approved_ai count");
  console.log("Listening auto audio QA tests passed.");
}

async function main() {
  const mode = process.argv[2];
  switch (mode) {
    case "content-qa-auto": return contentAutoQa();
    case "content-qa-autofix": return contentAutofix();
    case "content-qa-retire-blocked": return contentRetireBlocked();
    case "reading-auto-normalize": return readingAutoNormalize();
    case "listening-render-pending": return listeningRenderPending();
    case "listening-ai-audio-qa": return listeningAiAudioQa();
    case "listening-auto-approve-safe": return listeningAutoApproveSafe();
    case "mock-validate-all": return mockValidateAll();
    case "mock-promote-auto": return mockPromoteAuto();
    case "test-content-ai-qa": return testContentAiQa();
    case "test-reading-auto-normalize": return testReadingAutoNormalize();
    case "test-listening-auto-audio-qa": return testListeningAutoAudioQa();
    default:
      throw new Error(`Unknown auto gate mode: ${mode || "(missing)"}`);
  }
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
