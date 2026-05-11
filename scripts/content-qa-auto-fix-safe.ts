import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ensureDir, writeJsonReport } from "./lib/productionAuditUtils";

const qaRoot = join(process.cwd(), "reports", "ielts-content-qa");
const summaryPath = join(qaRoot, "blocker-summary.json");

function readSummary() {
  if (!existsSync(summaryPath)) return null;
  return JSON.parse(readFileSync(summaryPath, "utf8"));
}

function main() {
  ensureDir(qaRoot);
  const apply = process.argv.includes("--apply");
  const summary = readSummary();
  const generatedAt = new Date().toISOString();
  const actions = [
    {
      action: "official_wording_guard",
      mode: "already_enforced_by_tests_and_publish_gates",
      applied: false,
      reason: "Unsafe actual official wording is blocked by existing wording tests and content QA issue categories.",
    },
    {
      action: "learner_ready_audio_missing_block",
      mode: "report_gate",
      applied: false,
      reason: "Listening learner-ready still requires approved audioUrl; no fake audio approval is created.",
    },
    {
      action: "critical_content_blocklist",
      mode: apply ? "apply_requires_retire_critical_script" : "dry_run",
      applied: false,
      reason: "Critical content is not auto-approved. Use content:qa:retire-critical with explicit confirmation to create a blocklist.",
    },
    {
      action: "beta_warning_labels",
      mode: "policy_report",
      applied: false,
      reason: "Beta/unreviewed visibility is controlled by publish:all:beta and does not change qaStatus to pass.",
    },
  ];
  const output = {
    generatedAt,
    applyRequested: apply,
    sourceSummary: summary ? "reports/ielts-content-qa/blocker-summary.json" : "missing; run npm run content:qa:blockers first",
    safeAutofixAppliedToSourceContent: false,
    contentQaBypassed: false,
    actions,
  };
  writeJsonReport(join(qaRoot, "safe-autofix-log.json"), output);
  writeFileSync(join(qaRoot, "safe-autofix-log.md"), [
    "# Safe content QA auto-fix log",
    "",
    `Generated: ${generatedAt}`,
    "",
    "No source content was silently rewritten or approved.",
    "Safe fixes are represented as publish gates, blocklists, and beta labels unless a specific source mutation is implemented with confirmation.",
    "",
    ...actions.flatMap((action) => [
      `## ${action.action}`,
      "",
      `- Mode: ${action.mode}`,
      `- Applied: ${action.applied ? "yes" : "no"}`,
      `- Reason: ${action.reason}`,
      "",
    ]),
  ].join("\n"), "utf8");
  console.log(JSON.stringify({ ok: true, report: "reports/ielts-content-qa/safe-autofix-log.md", appliedToSourceContent: false }, null, 2));
}

main();
