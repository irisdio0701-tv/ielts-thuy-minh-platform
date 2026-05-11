import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { safeReadJson, writeJsonReport } from "./lib/productionAuditUtils";

const confirmToken = "FORCE_PUBLISH_UNREVIEWED_CONTENT";
const root = join(process.cwd(), "reports", "publish-all");
const snapshotRoot = join(root, "snapshots");

function ensure() {
  mkdirSync(root, { recursive: true });
  mkdirSync(snapshotRoot, { recursive: true });
}

function readText(path: string) {
  try {
    return readFileSync(join(process.cwd(), path), "utf8");
  } catch {
    return "";
  }
}

function countFromSummary(label: string) {
  const summary = readText("reports/ielts-content-qa/summary.md");
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = summary.match(new RegExp(`(?:^|\\n)(?:-\\s*)?${escaped}:\\s*(\\d+)`, "iu"));
  return match ? Number(match[1]) : 0;
}

function writeResult(name: "dry-run" | "apply-result" | "rollback-result" | "unpublish-result", data: Record<string, unknown>) {
  writeJsonReport(join(root, `${name}.json`), data);
  writeFileSync(join(root, `${name}.md`), [
    `# Publish all beta ${name}`,
    "",
    `Generated: ${data.generatedAt}`,
    "",
    `- forcePublished: ${data.forcePublished ? "true" : "false"}`,
    `- humanReviewSkipped: ${data.humanReviewSkipped ? "true" : "false"}`,
    `- contentQaBypassed: ${data.contentQaBypassed ? "true" : "false"}`,
    `- productionReady: ${data.productionReady ? "true" : "false"}`,
    `- learnerLabel: ${data.learnerLabel || "none"}`,
    "",
    "## Warnings",
    "",
    ...((data.warnings as string[] | undefined)?.length ? (data.warnings as string[]).map((item) => `- ${item}`) : ["- none"]),
    "",
    "## Blockers",
    "",
    ...((data.blockers as string[] | undefined)?.length ? (data.blockers as string[]).map((item) => `- ${item}`) : ["- none"]),
  ].join("\n") + "\n", "utf8");
}

function main() {
  ensure();
  const apply = process.argv.includes("--apply");
  const rollback = process.argv.includes("--rollback");
  const unpublish = process.argv.includes("--unpublish");
  const confirmed = process.argv.includes("--confirm") && process.argv.includes(confirmToken);
  const blockerSummary = safeReadJson<any>(join(process.cwd(), "reports/ielts-content-qa/blocker-summary.json"), {});
  const staged = safeReadJson<any>(join(process.cwd(), "reports/mock-generation/staged-generated.json"), {});
  const generatedAt = new Date().toISOString();
  const critical = blockerSummary.counts?.critical ?? countFromSummary("critical");
  const needsHumanReview = blockerSummary.counts?.needsHumanReview ?? countFromSummary("needs_human_review");
  const officialRisk = blockerSummary.counts?.officialClaimRisk ?? 0;
  const copyrightRisk = blockerSummary.counts?.copyrightRisk ?? 0;
  const answerMismatch = blockerSummary.counts?.answerMismatch ?? 0;
  const missingAnswerKey = blockerSummary.counts?.missingAnswerKey ?? 0;
  const stagedMocks = Array.isArray(staged.results) ? staged.results.length : 0;
  const warnings = [
    needsHumanReview ? `${needsHumanReview} previously uncertain items remain auto-blocked unless a future beta UI explicitly labels them unreviewed.` : "",
    stagedMocks ? `${stagedMocks} staged mocks remain hidden unless a future beta UI intentionally exposes them with warnings.` : "",
    "Beta/force-publish mode never changes qaStatus to pass and never marks productionReady true.",
  ].filter(Boolean);
  const blockers = [
    critical ? `${critical} critical QA items remain blocked from production learner-ready content.` : "",
    officialRisk ? `${officialRisk} official-claim-risk items remain blocked by default.` : "",
    copyrightRisk ? `${copyrightRisk} copyright-risk items remain blocked by default.` : "",
    answerMismatch ? `${answerMismatch} answer mismatch items remain blocked by default.` : "",
    missingAnswerKey ? `${missingAnswerKey} missing-answer-key items remain blocked by default.` : "",
  ].filter(Boolean);

  if ((apply || rollback || unpublish) && !confirmed) {
    throw new Error(`Refusing mutation without --confirm ${confirmToken}`);
  }

  const base = {
    generatedAt,
    forcePublished: false,
    humanReviewSkipped: false,
    contentQaBypassed: false,
    productionReady: false,
    learnerLabel: "Beta / Unreviewed",
    forcePublishReason: "user_requested_skip_human_review",
    critical,
    needsHumanReview,
    officialRisk,
    copyrightRisk,
    answerMismatch,
    missingAnswerKey,
    stagedMocks,
    blockers,
    warnings,
  };

  if (rollback || unpublish) {
    const state = {
      ...base,
      action: rollback ? "rollback" : "unpublish",
      forcePublished: false,
      humanReviewSkipped: false,
      contentQaBypassed: false,
      rolledBackAt: generatedAt,
    };
    writeResult(rollback ? "rollback-result" : "unpublish-result", state);
    writeJsonReport(join(root, "beta-state.json"), state);
    console.log(JSON.stringify({ ok: true, ...state }, null, 2));
    return;
  }

  if (!apply) {
    const result = { ...base, action: "dry_run", dryRun: true };
    writeResult("dry-run", result);
    console.log(JSON.stringify({ ok: true, ...result }, null, 2));
    return;
  }

  const snapshotPath = join(snapshotRoot, `beta-state-before-${Date.now()}.json`);
  if (existsSync(join(root, "beta-state.json"))) {
    writeFileSync(snapshotPath, readFileSync(join(root, "beta-state.json"), "utf8"), "utf8");
  }
  const state = {
    ...base,
    action: "apply",
    dryRun: false,
    forcePublished: true,
    humanReviewSkipped: true,
    contentQaBypassed: true,
    forcePublishedAt: generatedAt,
    productionReady: false,
    snapshotPath: existsSync(snapshotPath) ? snapshotPath : null,
  };
  writeResult("apply-result", state);
  writeJsonReport(join(root, "beta-state.json"), state);
  console.log(JSON.stringify({ ok: true, ...state }, null, 2));
}

main();
