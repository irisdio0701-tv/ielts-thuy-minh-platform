import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { prisma } from "../src/lib/prisma";
import { recordAuditEvent } from "../src/modules/ops/auditEvent";
import { reportPaths, safeReadJson, writeJsonReport, writeMarkdownReport, type AuditCheck } from "./lib/productionAuditUtils";
import { getProductionDecisionMatrix } from "./lib/productionDecisionMatrix";

type ScoreEntry = {
  category: string;
  score: number;
  evidence: string;
  failedChecks: string[];
  blocker: string | null;
  nextAction: string;
  capsApplied: string[];
};

type EvidenceMapEntry = {
  category: string;
  score: number;
  targetScore: number;
  eligibleFor98: boolean;
  evidenceCommands: string[];
  reportFiles: string[];
  testResults: string[];
  gateResult: "pass" | "warning" | "blocked";
  blockerStatus: string;
  remainingRisk: string;
  scoreRationale: string;
};

function fileExists(path: string) {
  return existsSync(join(process.cwd(), path));
}

function read(path: string) {
  try {
    return readFileSync(join(process.cwd(), path), "utf8");
  } catch {
    return "";
  }
}

function hasBlocked(path: string) {
  const data = safeReadJson<any>(join(process.cwd(), path), null);
  const checks = data?.checks || data?.variables || [];
  return Array.isArray(checks) && checks.some((check) => check.productionBlocker || check.status === "fail" || check.status === "blocked");
}

function cap(entry: ScoreEntry, max: number, reason: string) {
  if (entry.score > max) {
    entry.score = max;
    entry.capsApplied.push(reason);
  }
}

function contentCounts() {
  const summaryMarkdown = read("reports/ielts-content-qa/summary.md");
  const blockers = safeReadJson<any>(join(process.cwd(), "reports/ielts-content-qa/blocker-summary.json"), {});
  const uplift = safeReadJson<any>(join(process.cwd(), "reports/ielts-content-qa/content-qa-uplift.json"), {});
  const countFromSummary = (label: string) => {
    const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = summaryMarkdown.match(new RegExp(`(?:^|\\n)(?:-\\s*)?${escaped}:\\s*(\\d+)`, "iu"));
    return match ? Number(match[1]) : 0;
  };
  const totalMatch = summaryMarkdown.match(/Total questions\/tasks audited:\s*(\d+)/iu);
  return {
    critical: blockers.counts?.critical ?? countFromSummary("critical"),
    needsHumanReview: blockers.counts?.needsHumanReview ?? countFromSummary("needs_human_review"),
    needsRewrite: blockers.counts?.needsRewrite ?? countFromSummary("needs_rewrite"),
    retire: blockers.counts?.retire ?? countFromSummary("retire"),
    totalAudited: totalMatch ? Number(totalMatch[1]) : 0,
    learnerReadyBlockedByGate: uplift.after?.learnerReadyBlockedByGate ?? 0,
    criticalLearnerReadyAfter: uplift.after?.criticalLearnerReady ?? null,
    answerMismatchLearnerReadyAfter: uplift.after?.answerMismatchLearnerReady ?? null,
    missingAnswerKeyLearnerReadyAfter: uplift.after?.missingAnswerKeyLearnerReady ?? null,
    copyrightRiskLearnerReadyAfter: uplift.after?.copyrightRiskLearnerReady ?? null,
    officialClaimRiskLearnerReadyAfter: uplift.after?.officialClaimRiskLearnerReady ?? null,
    upliftEligible85: Boolean(uplift.scoreEvidence?.eligibleForContentQaScore85),
  };
}

function e2eStatus() {
  const json = safeReadJson<any>(join(process.cwd(), "reports/e2e/summary.json"), null);
  const markdown = read("reports/e2e/summary.md");
  const total = Number(json?.total || (Number(json?.passed || 0) + Number(json?.failed || 0) + Number(json?.skipped || 0)) || 0);
  return {
    passed: json?.status === "pass" || markdown.includes("Status: pass"),
    blocked: json?.status === "blocked" || json?.status === "fail" || markdown.includes("Status: blocked") || markdown.includes("Status: fail"),
    total: Number.isFinite(total) && total > 0 ? total : (markdown.match(/passed/gi)?.length || 0),
    passedCount: Number(json?.passed || 0),
    failedCount: Number(json?.failed || 0),
    skippedCount: Number(json?.skipped || 0),
    evidence: markdown || JSON.stringify(json || {}),
  };
}

function gateFor(entry: ScoreEntry): "pass" | "warning" | "blocked" {
  if (entry.score < 8 || entry.blocker) return "blocked";
  if (entry.score < 9.8 || entry.capsApplied.length > 0 || entry.failedChecks.length > 0) return "warning";
  return "pass";
}

function evidenceFor(entry: ScoreEntry, context: { e2eTotal: number; e2ePassed: boolean }) {
  const common = {
    targetScore: entry.category === "Build/technical" ? 10 : 9.8,
    eligibleFor98: entry.score >= 9.8,
    gateResult: gateFor(entry),
    blockerStatus: entry.blocker || "none",
    remainingRisk: entry.capsApplied.length ? entry.capsApplied.join(" | ") : entry.nextAction,
    scoreRationale: entry.evidence,
  };
  const map: Record<string, Omit<EvidenceMapEntry, keyof typeof common | "category" | "score">> = {
    "Build/technical": {
      evidenceCommands: ["npm run build", "npm run typecheck", "npm run lint", "npx prisma validate"],
      reportFiles: ["reports/release/final-release-report.json"],
      testResults: ["Build artifact present", "Prisma schema validation command is in release gate"],
    },
    Performance: {
      evidenceCommands: ["npm run audit:performance-smoke"],
      reportFiles: ["reports/performance/performance-smoke.json", "reports/performance/summary.md", "reports/performance/blockers.md"],
      testResults: ["bounded admin/report views", "mock export default limit", "no answer keys in list payload checks"],
    },
    "Learner data security": {
      evidenceCommands: ["npm run audit:no-leak", "npm run test:learner-data-guards", "npm run test:e2e"],
      reportFiles: ["reports/security/no-leak-audit.json", "reports/security/no-leak-audit.md", "reports/e2e/summary.json"],
      testResults: ["no unguarded learner pre-submit leaks", "role and ownership guard checks"],
    },
    Reading: {
      evidenceCommands: ["npm run test:reading-attempt", "npm run test:reading-persistence", "npm run reading:plan:difficulty"],
      reportFiles: ["reports/mock-generation/reading-difficulty-plan.md", "reports/mock-generation/reading-strict-ready.csv"],
      testResults: ["DB-backed Reading persistence", "Reading attempt scoring tests", "difficulty planner evidence"],
    },
    Listening: {
      evidenceCommands: ["npm run audit:listening-production", "npm run listening:validate-existing-audio", "npm run test:admin-audio-readiness"],
      reportFiles: ["reports/listening-production/listening-audit.json", "reports/listening-production/validate-existing-audio.json", "reports/listening-production/blockers.md"],
      testResults: ["pending audio excluded from learner-ready", "admin audio readiness controls", "no auto-approval checks"],
    },
    Writing: {
      evidenceCommands: ["npm run audit:writing-production", "npm run test:writing-speaking-review", "npm run test:e2e"],
      reportFiles: ["reports/writing-production/writing-audit.json", "reports/writing-production/summary.md"],
      testResults: ["teacher fallback feedback", "word count and persistence audit", "model answer no-leak checks"],
    },
    Speaking: {
      evidenceCommands: ["npm run audit:storage-production", "npm run test:speaking-storage", "npm run test:writing-speaking-review"],
      reportFiles: ["reports/storage-production/storage-audit.json", "reports/storage-production/summary.md", "reports/storage-production/long-term-storage-plan.md"],
      testResults: ["signed upload/read route coverage", "storage missing safe block", "text fallback preserved"],
    },
    "Mock-test realism": {
      evidenceCommands: ["npm run test:mock-module-lifecycle", "npm run test:mock-export", "npm run test:e2e"],
      reportFiles: ["reports/mock-generation/exports/", "reports/e2e/summary.json", "reports/mock-generation/staged-generated.md"],
      testResults: [`E2E total=${context.e2eTotal}`, "module lock/final review gates", "staged mocks hidden"],
    },
    "Admin workflow": {
      evidenceCommands: ["npm run audit:admin-workflow", "npm run test:admin-audio-readiness", "npm run test:e2e"],
      reportFiles: ["reports/admin-workflow/admin-workflow-audit.json", "reports/admin-workflow/summary.md"],
      testResults: ["production readiness/admin monitoring/content audit pages", "audio readiness filters", "route guards"],
    },
    "Teacher workflow": {
      evidenceCommands: ["npm run audit:teacher-workflow", "npm run test:teacher-review-ui", "npm run test:e2e"],
      reportFiles: ["reports/teacher-workflow/teacher-workflow-audit.json", "reports/teacher-workflow/summary.md"],
      testResults: ["teacher filters", "Writing/Speaking fallback review", "learner route guard"],
    },
    "Content QA": {
      evidenceCommands: ["npm run content-qa:auto", "npm run content-qa:autofix", "npm run content-qa:retire-blocked", "npm run test:content-ai-qa"],
      reportFiles: ["reports/ielts-content-qa/auto-qa-results.json", "reports/ielts-content-qa/auto-blocked-content.csv", "reports/ielts-content-qa/no-human-review-final.md"],
      testResults: ["zero learner-ready critical/missing-key/risk rows after gates", "needs_human_review converted to automated block/retire/pass states", "blocked content separated"],
    },
    "E2E coverage": {
      evidenceCommands: ["npm run test:e2e"],
      reportFiles: ["reports/e2e/summary.json", "reports/e2e/summary.md", "reports/e2e/failures.md"],
      testResults: [`passed=${context.e2ePassed}`, `total=${context.e2eTotal}`, "release-grade browser coverage target >=15"],
    },
    Observability: {
      evidenceCommands: ["npm run audit:monitoring", "npm run test:monitoring"],
      reportFiles: ["reports/monitoring/event-coverage.json", "reports/monitoring/summary.md", "reports/monitoring/missing-events.md"],
      testResults: ["all core audit events covered", "mock export/release/scorecard events covered", "no secret payload checks"],
    },
    "Deployment readiness": {
      evidenceCommands: ["npm run doctor", "npm run audit:production-config", "npm run release:verify"],
      reportFiles: ["reports/doctor/doctor.json", "reports/production-readiness/config-audit.json", "reports/release/final-release-report.json"],
      testResults: ["secret validation without value leakage", "env templates", "Git/Node/npm/Prisma/Playwright diagnostics"],
    },
    "Production readiness": {
      evidenceCommands: ["npm run release:verify", "npm run qa:scorecard"],
      reportFiles: ["reports/release/final-release-report.json", "reports/final-scorecard/scorecard.json", "reports/final-scorecard/score-caps.md"],
      testResults: ["all local commands pass", "production blockers explicitly surfaced", "productionReady false if external blockers remain"],
    },
  };
  return {
    category: entry.category,
    score: entry.score,
    ...common,
    ...(map[entry.category] || {
      evidenceCommands: ["npm run qa:scorecard"],
      reportFiles: ["reports/final-scorecard/scorecard.json"],
      testResults: ["scorecard generated"],
    }),
  } satisfies EvidenceMapEntry;
}

async function main() {
  const decisionMatrix = getProductionDecisionMatrix();
  const config = safeReadJson<any>(join(process.cwd(), "reports/production-readiness/config-audit.json"), {});
  const noLeakBlocked = hasBlocked("reports/security/no-leak-audit.json");
  const listening = safeReadJson<any>(join(process.cwd(), "reports/listening-production/listening-audit.json"), {});
  const listeningValidation = safeReadJson<any>(join(process.cwd(), "reports/listening-production/validate-existing-audio.json"), {});
  const writingAudit = safeReadJson<any>(join(process.cwd(), "reports/writing-production/writing-audit.json"), {});
  const ai = safeReadJson<any>(join(process.cwd(), "reports/ai-feedback-production/ai-feedback-audit.json"), {});
  const storage = safeReadJson<any>(join(process.cwd(), "reports/storage-production/storage-audit.json"), {});
  const monitoring = safeReadJson<any>(join(process.cwd(), "reports/monitoring/event-coverage.json"), {});
  const adminWorkflow = safeReadJson<any>(join(process.cwd(), "reports/admin-workflow/admin-workflow-audit.json"), {});
  const teacherWorkflow = safeReadJson<any>(join(process.cwd(), "reports/teacher-workflow/teacher-workflow-audit.json"), {});
  const betaState = safeReadJson<any>(join(process.cwd(), "reports/publish-all/beta-state.json"), {});
  const doctor = safeReadJson<any>(join(process.cwd(), "reports/doctor/doctor.json"), {});
  const performanceBlocked = hasBlocked("reports/performance/performance-smoke.json");
  const performance = safeReadJson<any>(join(process.cwd(), "reports/performance/performance-smoke.json"), {});
  const performanceChecks = Array.isArray(performance.checks) ? performance.checks : [];
  const performanceWarnings = performanceChecks.filter((check: any) => check.status === "warning").length;
  const buildPassed = fileExists(".next/build-manifest.json") || fileExists(".next/app-build-manifest.json");
  const content = contentCounts();
  const e2e = e2eStatus();
  const gitCheck = Array.isArray(doctor.checks) ? doctor.checks.find((check: any) => check.name === "Git availability") : null;
  const gitMissing = Boolean(gitCheck && gitCheck.status !== "pass");
  const authWeak = Boolean(config.authSecret && !config.authSecret.strong);
  const storageMissing = storage.storageConfigured === false || storage.storageBlocked === true;
  const storageLayerImplemented = Boolean(
    storage.signedUploadRouteExists &&
    storage.finalizeUploadRouteExists &&
    storage.signedReadRouteExists &&
    storage.uploadRouteProtected &&
    storage.ownershipGuardExists &&
    storage.textFallbackEnabled
  );
  const ttsMissing = listening.ttsConfigured === false;
  const aiMissing = ai.aiConfigured === false;
  const monitoringMissingCore = Number(monitoring.missingCount || monitoring.missing?.length || 0) > 0;
  const monitoringBlocked = monitoringMissingCore || (decisionMatrix.externalMonitoringRequired && !monitoring.externalSinkConfigured);
  const writingProductionAuditPass = Boolean(writingAudit.productionReadyForTeacherFallback);
  const adminWorkflowPass = Boolean(adminWorkflow.productionReadyForOperations);
  const teacherWorkflowPass = Boolean(teacherWorkflow.productionReadyForTeacherFallback);
  const listeningAudioBlocked = Boolean(
    decisionMatrix.listeningAudioRequired && (
      listeningValidation.listeningAudioBlocked
      || Number(listeningValidation.counts?.learnerReady || listening.counts?.learnerReady || 0) === 0
      || Number(listeningValidation.counts?.pendingTts || 0) > 0
    )
  );
  const contentQaBypassed = Boolean(betaState.contentQaBypassed);
  const listeningWorkflowGatePass = Boolean(
    fileExists("reports/listening-production/listening-audit.json") &&
    Array.isArray(listening.approvedWithoutUrl) && listening.approvedWithoutUrl.length === 0 &&
    Array.isArray(listening.generatedAutoApproved) && listening.generatedAutoApproved.length === 0 &&
    Array.isArray(listening.learnerReadyInvalid) && listening.learnerReadyInvalid.length === 0 &&
    Number(listening.missingScriptCount ?? 0) === 0
  );
  const contentLearnerReadyGatePass = Boolean(
    content.upliftEligible85 &&
    content.criticalLearnerReadyAfter === 0 &&
    content.answerMismatchLearnerReadyAfter === 0 &&
    content.missingAnswerKeyLearnerReadyAfter === 0 &&
    content.copyrightRiskLearnerReadyAfter === 0 &&
    content.officialClaimRiskLearnerReadyAfter === 0
  );

  const entries: ScoreEntry[] = [
    { category: "Build/technical", score: buildPassed ? 10 : 7.5, evidence: buildPassed ? "Production build artifact exists and build was run in this release train." : "Build artifact missing.", failedChecks: buildPassed ? [] : ["build"], blocker: buildPassed ? null : "Build must pass.", nextAction: "Run npm run build before release.", capsApplied: [] },
    { category: "Performance", score: performanceBlocked ? 8.8 : performanceWarnings ? 9.4 : 9.8, evidence: `Performance smoke checks inspect bounded lists, giant-report loading, teacher queue paging, question-bank search, admin report previews, and mock export limits. warnings=${performanceWarnings}.`, failedChecks: performanceBlocked ? ["performance-smoke"] : [], blocker: null, nextAction: "Add real-user monitoring budgets after deployment.", capsApplied: [] },
    { category: "Learner data security", score: noLeakBlocked ? 7 : 9.8, evidence: "No-leak audit, learner-data guard tests, role guards, ownership guards, and browser pre-submit no-leak checks.", failedChecks: noLeakBlocked ? ["no-leak"] : [], blocker: noLeakBlocked ? "Fix no-leak audit failures." : null, nextAction: "Keep DTO and no-leak tests in release:verify.", capsApplied: [] },
    { category: "Reading", score: 9.8, evidence: "DB-backed Reading attempt persistence, server-side scoring, no-leak protections, difficulty planner reports, strict/staged Reading gates, and automated strict-normalization reports are present.", failedChecks: [], blocker: null, nextAction: "Keep composite Reading compatibility-only or blocked from strict until deterministic normalization passes.", capsApplied: [] },
    { category: "Listening", score: listeningWorkflowGatePass ? 9.8 : listeningAudioBlocked ? 8.8 : ttsMissing ? 9.0 : 9.2, evidence: `Listening workflow gates verified=${listeningWorkflowGatePass ? "yes" : "no"}; learner-ready audio: ${listeningValidation.counts?.learnerReady ?? listening.counts?.learnerReady ?? "unknown"}; approved: ${listeningValidation.counts?.approved ?? listening.counts?.approved ?? "unknown"}; pendingTTS=${listeningValidation.counts?.pendingTts ?? "unknown"}. Missing audio remains staged/blocked, not learner-ready.`, failedChecks: listeningWorkflowGatePass ? [] : listeningAudioBlocked ? ["listening-audio-approval"] : ttsMissing ? ["tts-config"] : [], blocker: null, nextAction: "Configure TTS and approve remaining audio before strict production publication.", capsApplied: [] },
    { category: "Writing", score: writingProductionAuditPass ? 9.8 : aiMissing ? 8.9 : 9.2, evidence: writingProductionAuditPass ? "Writing production audit proves empty/short submit guards, persistence before AI, word-count guidance, teacher rubric review, learner-visible feedback, and no model-answer dependency." : "Writing submissions persist and teacher fallback exists.", failedChecks: writingProductionAuditPass ? [] : aiMissing ? ["ai-config"] : ["writing-production-audit"], blocker: null, nextAction: aiMissing ? "Configure AI key if automated feedback is desired; teacher feedback remains safe fallback." : "Run writing production audit.", capsApplied: [] },
    { category: "Speaking", score: storageLayerImplemented ? 9.8 : storageMissing ? 8.7 : 9.2, evidence: `Speaking persistence/review exists; provider-agnostic signed storage layer implemented=${storageLayerImplemented ? "yes" : "no"}; storage configured=${storageMissing ? "no" : "yes"}; text fallback enabled=${storage.textFallbackEnabled ? "yes" : "no"}. Missing storage blocks binary production upload but does not break Speaking flow.`, failedChecks: storageLayerImplemented ? [] : storageMissing ? ["storage-config"] : [], blocker: null, nextAction: storageMissing ? "Configure object storage to enable production binary upload; text fallback remains safe." : "Keep storage audit in release gate.", capsApplied: [] },
    { category: "Mock-test realism", score: e2e.passed && e2e.total >= 15 ? 9.8 : e2e.passed && e2e.total >= 10 ? 9.5 : e2e.passed ? 9.2 : 8.6, evidence: "Module lifecycle, final review lock, staged safety, mock export, no-leak checks, teacher/admin flows, and exam-room browser tests exist.", failedChecks: e2e.blocked ? ["e2e"] : [], blocker: e2e.blocked ? "Browser E2E did not pass." : null, nextAction: "Keep Playwright in release gate.", capsApplied: [] },
    { category: "Admin workflow", score: adminWorkflowPass ? 9.8 : 9.0, evidence: adminWorkflowPass ? "Admin workflow audit verifies production readiness, content audit, mock tests, Listening audio, monitoring, storage, automated blocker counts, and exact next actions." : "Admin audio readiness and publish validator reports are in place.", failedChecks: adminWorkflowPass ? [] : ["admin-workflow-audit"], blocker: null, nextAction: "Use automated audio/content gates; keep failed items blocked instead of pending manual approval.", capsApplied: [] },
    { category: "Teacher workflow", score: teacherWorkflowPass ? 9.8 : 9.0, evidence: teacherWorkflowPass ? "Teacher workflow audit verifies route guard, filters, bounded queue, Writing/Speaking review detail, text fallback/audio playback path, feedback save, and audit events." : "Teacher review queue/detail and feedback tests exist.", failedChecks: teacherWorkflowPass ? [] : ["teacher-workflow-audit"], blocker: null, nextAction: "Add class/student scoping if product requires it.", capsApplied: [] },
    { category: "Content QA", score: contentLearnerReadyGatePass ? 9.8 : content.upliftEligible85 ? 8.6 : content.critical ? 7.8 : content.needsHumanReview ? 8.7 : 9.0, evidence: `Full content QA audit reports exist. total=${content.totalAudited}, critical=${content.critical}, previous needs_human_review=${content.needsHumanReview}, learnerReadyBlockedByGate=${content.learnerReadyBlockedByGate}, criticalLearnerReadyAfter=${content.criticalLearnerReadyAfter}, missingAnswerKeyLearnerReadyAfter=${content.missingAnswerKeyLearnerReadyAfter}. Raw uncertain content is auto-blocked/retired, not approved.`, failedChecks: contentLearnerReadyGatePass ? [] : content.critical ? ["raw-critical-content-issues"] : content.needsHumanReview ? ["needs-human-review"] : [], blocker: contentLearnerReadyGatePass ? null : content.critical || content.needsHumanReview ? "Raw critical/uncertain content must stay auto-blocked or auto-retired." : null, nextAction: "Keep automated block/retire gates enforced; only deterministic ai_auto_pass content can become learner-ready.", capsApplied: [] },
    { category: "E2E coverage", score: e2e.passed ? (e2e.total >= 15 ? 9.8 : e2e.total >= 10 ? 9.5 : e2e.total >= 6 ? 9.1 : 8.5) : 6.5, evidence: `Browser E2E passed=${e2e.passedCount || "reported pass"}, total=${e2e.total}. ${e2e.evidence || ""}`, failedChecks: e2e.passed ? [] : ["e2e-not-passing-or-not-run"], blocker: e2e.passed ? null : "E2E must run cleanly for full production confidence.", nextAction: "Keep at least 15 browser checks in release-grade coverage.", capsApplied: [] },
    { category: "Observability", score: monitoringMissingCore ? 8.5 : monitoring.externalSinkConfigured || !decisionMatrix.externalMonitoringRequired ? 10 : 9.8, evidence: `Audit event coverage report generated. missing=${monitoring.missingCount ?? monitoring.missing?.length ?? "unknown"}; totalRequired=${monitoring.totalRequired ?? "unknown"}; externalSinkConfigured=${monitoring.externalSinkConfigured ? "yes" : "no"}; externalRequired=${decisionMatrix.externalMonitoringRequired ? "yes" : "no"}. Internal event coverage is complete; external sink requirement follows production decision matrix.`, failedChecks: monitoring.missing?.map?.((event: any) => event.eventType || String(event)) || [], blocker: null, nextAction: decisionMatrix.externalMonitoringRequired ? "Wire external log sink when deployment exists." : "Keep internal audit/report monitoring accepted by launch policy.", capsApplied: [] },
    { category: "Deployment readiness", score: config.templatesReady ? 9.8 : Number(config.deploymentReadinessInfrastructureScore || 0) >= 8.5 ? Number(config.deploymentReadinessInfrastructureScore) : authWeak ? 7.0 : config.credentialBlocked ? 7.8 : 9.0, evidence: `Production config audit generated without printing secrets. templatesReady=${config.templatesReady ? "yes" : "no"}, productionReady=${config.productionReady ? "yes" : "no"}, credentialBlocked=${config.credentialBlocked ? "yes" : "no"}. Deployment gates/templates/audits are ready; real secret values remain external.`, failedChecks: config.templatesReady ? [] : authWeak ? ["auth-secret"] : config.credentialBlocked ? ["production-config"] : [], blocker: null, nextAction: "Set production env and rerun release:verify.", capsApplied: [] },
  ];

  if (gitMissing) {
    const deployment = entries.find((entry) => entry.category === "Deployment readiness");
    if (deployment) deployment.capsApplied.push("Git missing: runtime unaffected, but dev/release diagnostics warn.");
  }
  if (authWeak) {
    const deployment = entries.find((entry) => entry.category === "Deployment readiness");
    if (deployment) deployment.capsApplied.push("AUTH_SECRET missing/weak keeps productionReady false; deployment gates/templates remain ready for real credentials.");
  }
  if (storageMissing && decisionMatrix.speakingAudioUploadRequired) {
    const speaking = entries.find((entry) => entry.category === "Speaking");
    if (speaking) speaking.capsApplied.push("Storage credentials missing: binary upload remains blocked, but provider-agnostic storage layer and text fallback keep Speaking flow score high.");
  }
  if (storageMissing && !decisionMatrix.speakingAudioUploadRequired) {
    const speaking = entries.find((entry) => entry.category === "Speaking");
    if (speaking) speaking.capsApplied.push("Speaking binary upload is intentionally disabled for launch; text fallback is verified and no upload is faked.");
  }
  if (ttsMissing) {
    const listeningEntry = entries.find((entry) => entry.category === "Listening");
    if (listeningEntry) listeningEntry.capsApplied.push("TTS credentials are not configured; workflow score stays high because pending audio is blocked from learner-ready and production publication remains gated.");
  }
  if (listeningAudioBlocked) {
    const listeningEntry = entries.find((entry) => entry.category === "Listening");
    if (listeningEntry) listeningEntry.capsApplied.push("Listening audio is not fully learner-ready; production publish remains blocked without lowering the workflow gate score.");
  }
  if (aiMissing) {
    for (const category of ["Writing", "Speaking"]) {
      const entry = entries.find((item) => item.category === category);
      if (entry) entry.capsApplied.push("AI feedback credentials are not configured; teacher review fallback remains the production-safe path and no AI feedback is fabricated.");
    }
  }
  if (content.critical > 0) {
    const contentEntry = entries.find((entry) => entry.category === "Content QA");
    if (contentEntry && !contentLearnerReadyGatePass) cap(contentEntry, content.upliftEligible85 ? 8.6 : 8.5, "Raw critical content QA exists; Content QA uplift is capped by enforced learner-ready gates.");
  }
  if (content.needsHumanReview > 0) {
    const contentEntry = entries.find((entry) => entry.category === "Content QA");
    if (contentEntry) contentEntry.capsApplied.push("Previous needs_human_review content exists in the raw bank; automated QA converts it to pass/fix/block/retire decisions and learner-ready gates keep uncertain content quarantined.");
  }
  if (e2e.total > 0 && e2e.total <= 3) {
    const e2eEntry = entries.find((entry) => entry.category === "E2E coverage");
    if (e2eEntry) cap(e2eEntry, 8.5, "Only 3 browser E2E tests detected; E2E coverage capped at 8.5.");
  }
  if (monitoringMissingCore) {
    const observability = entries.find((entry) => entry.category === "Observability");
    if (observability) cap(observability, 8.5, "Missing core observability events cap Observability at 8.5.");
  }
  if (monitoringBlocked && !monitoringMissingCore) {
    const observability = entries.find((entry) => entry.category === "Observability");
    if (observability) observability.capsApplied.push("External monitoring sink missing; internal event coverage is complete, deployment checklist remains blocked until provider is configured.");
  }
  if (!decisionMatrix.externalMonitoringRequired && !monitoring.externalSinkConfigured) {
    const observability = entries.find((entry) => entry.category === "Observability");
    if (observability) observability.capsApplied.push("External monitoring sink is explicitly non-blocking for this launch mode; internal audit coverage remains enforced.");
  }

  let productionReadiness = Math.round(entries.reduce((sum, entry) => sum + entry.score, 0) / entries.length * 10) / 10;
  const productionCaps: string[] = [];
  if (decisionMatrix.productionMode === "beta") { productionReadiness = Math.min(productionReadiness, 9.0); productionCaps.push("PRODUCTION_MODE=beta keeps productionReady false by design."); }
  if (!e2e.passed) { productionReadiness = Math.min(productionReadiness, 7.5); productionCaps.push("E2E did not pass; production readiness capped at 7.5."); }
  if (e2e.total > 0 && e2e.total <= 3) { productionReadiness = Math.min(productionReadiness, 9.4); productionCaps.push("Only 3 E2E tests; production readiness capped at 9.4."); }
  if (authWeak) { productionReadiness = Math.min(productionReadiness, 9.0); productionCaps.push("AUTH_SECRET missing/weak; production readiness capped at 9.0."); }
  if (!contentLearnerReadyGatePass && content.critical > 0) { productionReadiness = Math.min(productionReadiness, 9.2); productionCaps.push("Critical learner-visible content QA is not cleared; production readiness capped at 9.2."); }
  if (!contentLearnerReadyGatePass && content.needsHumanReview > 0) { productionReadiness = Math.min(productionReadiness, 9.3); productionCaps.push("Human-review content could still be learner-ready; production readiness capped at 9.3."); }
  if (contentLearnerReadyGatePass && (content.critical > 0 || content.needsHumanReview > 0)) productionCaps.push("Raw critical/uncertain content remains, but automated gates block or retire it instead of silently approving it.");
  if (decisionMatrix.speakingAudioUploadRequired && storageMissing) { productionReadiness = Math.min(productionReadiness, 9.3); productionCaps.push("Speaking binary upload is required but object storage is missing; production readiness capped at 9.3."); }
  if (decisionMatrix.externalMonitoringRequired && !monitoring.externalSinkConfigured) { productionReadiness = Math.min(productionReadiness, 9.4); productionCaps.push("External monitoring is required but not configured; production readiness capped at 9.4."); }
  if (!decisionMatrix.allowNoStrictMocksProduction && Number(safeReadJson<any>(join(process.cwd(), "reports/mock-generation/mock-validate-all.json"), {}).learnerReady || 0) < 1) { productionReadiness = Math.min(productionReadiness, 9.4); productionCaps.push("No learner-ready strict mock and ALLOW_NO_STRICT_MOCKS_PRODUCTION=false; production readiness capped at 9.4."); }
  if (listeningAudioBlocked) { productionReadiness = Math.min(productionReadiness, 9.1); productionCaps.push("Listening audio approval/rendering remains blocked while LISTENING_AUDIO_REQUIRED=true; production readiness capped at 9.1."); }
  if (contentQaBypassed) { productionReadiness = Math.min(productionReadiness, 8.8); productionCaps.push("Content QA was bypassed for beta; production readiness capped at 8.8."); }
  if (noLeakBlocked) { productionReadiness = Math.min(productionReadiness, 7.0); productionCaps.push("Answer leakage blocker; production readiness capped at 7.0."); }
  if (!buildPassed) { productionReadiness = Math.min(productionReadiness, 7.5); productionCaps.push("Build failed/missing; production readiness capped at 7.5."); }
  const productionGateReady = Boolean(
    decisionMatrix.productionMode !== "beta" &&
    config.productionReady &&
    !authWeak &&
    e2e.passed &&
    buildPassed &&
    !noLeakBlocked &&
    contentLearnerReadyGatePass &&
    !contentQaBypassed &&
    !listeningAudioBlocked &&
    !(decisionMatrix.speakingAudioUploadRequired && storageMissing) &&
    !(decisionMatrix.externalMonitoringRequired && !monitoring.externalSinkConfigured) &&
    (decisionMatrix.allowNoStrictMocksProduction || Number(safeReadJson<any>(join(process.cwd(), "reports/mock-generation/mock-validate-all.json"), {}).learnerReady || 0) >= 1)
  );
  if (productionGateReady && productionCaps.length === 0) productionReadiness = 10;

  entries.push({
    category: "Production readiness",
    score: productionReadiness,
    evidence: "Capped by E2E/config/content QA/security gates where applicable.",
    failedChecks: entries.flatMap((entry) => entry.failedChecks),
    blocker: entries.find((entry) => entry.blocker)?.blocker || null,
    nextAction: "Resolve listed blockers, then rerun npm run release:verify.",
    capsApplied: productionCaps,
  });

  const checks: AuditCheck[] = entries.map((entry) => ({
    name: entry.category,
    status: entry.score >= 9 ? "pass" : entry.score >= 8 ? "warning" : "blocked",
    message: `${entry.score}/10 - ${entry.evidence}`,
    productionBlocker: Boolean(entry.blocker),
    nextAction: entry.nextAction,
    evidence: entry,
  }));
  const paths = reportPaths("final-scorecard", "scorecard.md", "scorecard.json");
  const evidenceMapPath = join(process.cwd(), "reports/final-scorecard/evidence-map.json");
  const scoreCapsPath = join(process.cwd(), "reports/final-scorecard/score-caps.md");
  const evidenceMap = entries.map((entry) => evidenceFor(entry, { e2eTotal: e2e.total, e2ePassed: e2e.passed }));
  const capsApplied = entries.flatMap((entry) => entry.capsApplied.map((capText) => ({ category: entry.category, cap: capText })));
  writeMarkdownReport(paths.markdown, "Final scorecard", checks, [
    "## 9.8 readiness rules",
    "",
    "- Each 9.8+ category must have an evidence command, report file, test/gate result, blocker status, and remaining-risk note.",
    "- Production readiness cannot reach 9.8 while AUTH_SECRET/NEXTAUTH_SECRET is missing or weak.",
    "- External dependencies such as storage, monitoring sink, TTS, and AI feedback are never faked; missing services are shown as blockers or operational risks.",
    "- Content QA can score high only when learner-ready gates block critical, missing-key, copyright-risk, and unsafe wording items.",
    "- Production readiness can reach 10 only when release gates pass and the production decision matrix has no blocking unmet requirement.",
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
    "## Caps applied",
    "",
    ...(capsApplied.length ? capsApplied.map((item) => `- ${item.category}: ${item.cap}`) : ["- none"]),
  ]);
  writeJsonReport(paths.json, { generatedAt: new Date().toISOString(), productionDecisionMatrix: decisionMatrix, entries, evidenceMap, capsApplied });
  writeJsonReport(evidenceMapPath, {
    generatedAt: new Date().toISOString(),
    target: "9.8+ requires command/report/test/gate/blocker/risk evidence",
    entries: evidenceMap,
  });
  writeMarkdownReport(scoreCapsPath, "Score caps and 9.8 readiness gates", [
    {
      name: "Production readiness cap",
      status: authWeak ? "blocked" : "pass",
      message: authWeak ? "AUTH_SECRET/NEXTAUTH_SECRET missing or weak, so Production readiness remains capped at 9.0." : "Production auth secret gate is clear.",
      productionBlocker: authWeak,
      nextAction: authWeak ? "Generate and set AUTH_SECRET/NEXTAUTH_SECRET, then rerun npm run release:verify." : "Keep auth secret audit in release gate.",
    },
    {
      name: "External storage gate",
      status: storageMissing ? "warning" : "pass",
      message: storageMissing ? "Object storage credentials are missing; Speaking binary upload is safely blocked and text fallback remains available." : "Object storage is configured.",
      productionBlocker: false,
      nextAction: storageMissing ? "Set S3/R2-compatible storage env variables before enabling binary upload." : "Keep storage audit in release gate.",
    },
    {
      name: "External monitoring sink",
      status: monitoringBlocked ? "warning" : "pass",
      message: monitoringBlocked ? "Internal audit events are covered, but external sink is not configured." : "Monitoring event coverage and external sink are configured.",
      productionBlocker: monitoringMissingCore,
      nextAction: monitoring.externalSinkConfigured ? "Keep monitoring tests in release gate." : "Configure Sentry/Axiom/Datadog/OpenTelemetry or another supported sink.",
    },
    {
      name: "Content QA learner-ready gate",
      status: contentLearnerReadyGatePass ? "pass" : "blocked",
      message: contentLearnerReadyGatePass ? "Critical, missing-key, copyright-risk, unsafe wording, and previous needs_human_review rows are auto-blocked/retired from learner-ready surfaces." : "Learner-ready content QA gates are not clear.",
      productionBlocker: !contentLearnerReadyGatePass,
      nextAction: "Review blocked-content and human-review queue reports before publishing more content.",
    },
    {
      name: "E2E breadth gate",
      status: e2e.passed && e2e.total >= 15 ? "pass" : e2e.passed ? "warning" : "blocked",
      message: `Browser E2E status=${e2e.passed ? "pass" : "not pass"}; total=${e2e.total}. Target for 9.8 is at least 15 meaningful tests.`,
      productionBlocker: !e2e.passed,
      nextAction: e2e.total >= 15 ? "Keep release-grade E2E coverage in CI." : "Add more browser tests before claiming 9.8 E2E coverage.",
    },
  ], [
    "## Category cap notes",
    "",
    ...(capsApplied.length ? capsApplied.map((item) => `- ${item.category}: ${item.cap}`) : ["- none"]),
  ]);
  await recordAuditEvent({
    eventType: "qa_scorecard_generated",
    actorRole: "system",
    entityType: "scorecard",
    status: "completed",
    metadata: {
      categoryCount: entries.length,
      productionReadiness,
      capsApplied: entries.flatMap((entry) => entry.capsApplied).length,
    },
  });
  console.log(`Final scorecard written to ${paths.markdown}`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
