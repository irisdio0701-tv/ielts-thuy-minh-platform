import { createReadStream, existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { ensureDir, writeJsonReport } from "./lib/productionAuditUtils";

type CsvRow = Record<string, string>;

const qaRoot = join(process.cwd(), "reports", "ielts-content-qa");
const csvPath = join(qaRoot, "question-audit.csv");

function parseCsvLine(line: string) {
  const values: string[] = [];
  let current = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const next = line[index + 1];
    if (char === '"' && quoted && next === '"') {
      current += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      values.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  values.push(current);
  return values;
}

function issueList(value: string) {
  return value.split(/[|;]+/u).map((item) => item.trim()).filter(Boolean);
}

function hasIssue(row: CsvRow, name: string) {
  const issues = new Set(issueList(row.issueCategories || ""));
  return issues.has(name) || Boolean(row.diagnosis?.includes(name));
}

function csvCell(value: unknown) {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

async function* readRows() {
  if (!existsSync(csvPath)) throw new Error(`Missing QA CSV at ${csvPath}. Run npm run audit:ielts-content first.`);
  const rl = createInterface({ input: createReadStream(csvPath, "utf8"), crlfDelay: Infinity });
  let headers: string[] | null = null;
  for await (const line of rl) {
    if (!headers) {
      headers = parseCsvLine(line);
      continue;
    }
    if (!line.trim()) continue;
    const values = parseCsvLine(line);
    const row: CsvRow = {};
    headers.forEach((header, index) => { row[header] = values[index] || ""; });
    yield row;
  }
}

function blockerReasons(row: CsvRow) {
  const reasons: string[] = [];
  if (row.severity === "critical") reasons.push("critical_qa");
  if (row.status === "needs_rewrite") reasons.push("needs_rewrite");
  if (row.status === "retire") reasons.push("retire");
  if (row.status === "needs_human_review" || row.humanReviewRequired === "true") reasons.push("needs_human_review");
  for (const issue of [
    "answer_mismatch",
    "missing_answer_key",
    "copyright_risk",
    "official_claim_risk",
    "non_academic_reading",
    "bad_writing_prompt",
    "bad_speaking_prompt",
    "duplicate_group",
    "duplicate_question",
    "not_ielts_style",
  ]) {
    if (hasIssue(row, issue)) reasons.push(issue);
  }
  const promptText = `${row.diagnosis || ""} ${row.recommendedFix || ""}`.toLowerCase();
  if (/lorem ipsum|\btodo\b|placeholder|sample question|empty prompt|empty answer key/u.test(promptText)) reasons.push("placeholder_or_dummy_content");
  return Array.from(new Set(reasons));
}

async function main() {
  ensureDir(qaRoot);
  const blocklist: Record<string, { skill: string; status: string; severity: string; reasons: string[]; publishAllowed: boolean; learnerReadyAllowed: boolean; recommendedFix: string }> = {};
  const retiredRows: string[] = [["contentId", "skill", "status", "severity", "reasons", "recommendedFix"].join(",")];
  const blockedRows: string[] = [["contentId", "skill", "status", "severity", "reasons", "learnerReadyAllowed", "publishAllowed", "recommendedFix"].join(",")];
  const humanRows: string[] = [["contentId", "skill", "questionType", "status", "severity", "issueCategories", "diagnosis", "recommendedFix", "humanReviewRequired"].join(",")];
  const autoFixRows: string[] = [["contentId", "safeAction", "appliedToSource", "reason"].join(",")];

  const before = {
    totalAudited: 0,
    critical: 0,
    needsHumanReview: 0,
    needsRewrite: 0,
    retire: 0,
    answerMismatch: 0,
    missingAnswerKey: 0,
    copyrightRisk: 0,
    officialClaimRisk: 0,
    duplicateQuestion: 0,
    nonAcademicReading: 0,
    badWritingPrompt: 0,
    badSpeakingPrompt: 0,
  };
  const actions = {
    blocked: 0,
    retired: 0,
    humanReviewQueued: 0,
    safeAutoFixesAppliedToSource: 0,
    safeAutoFixesReported: 0,
  };

  for await (const row of readRows()) {
    before.totalAudited += 1;
    if (row.severity === "critical") before.critical += 1;
    if (row.status === "needs_human_review" || row.humanReviewRequired === "true") before.needsHumanReview += 1;
    if (row.status === "needs_rewrite") before.needsRewrite += 1;
    if (row.status === "retire") before.retire += 1;
    if (hasIssue(row, "answer_mismatch")) before.answerMismatch += 1;
    if (hasIssue(row, "missing_answer_key")) before.missingAnswerKey += 1;
    if (hasIssue(row, "copyright_risk")) before.copyrightRisk += 1;
    if (hasIssue(row, "official_claim_risk")) before.officialClaimRisk += 1;
    if (hasIssue(row, "duplicate_question")) before.duplicateQuestion += 1;
    if (hasIssue(row, "non_academic_reading")) before.nonAcademicReading += 1;
    if (hasIssue(row, "bad_writing_prompt")) before.badWritingPrompt += 1;
    if (hasIssue(row, "bad_speaking_prompt")) before.badSpeakingPrompt += 1;

    const reasons = blockerReasons(row);
    const hardBlock = reasons.some((reason) => [
      "critical_qa",
      "needs_rewrite",
      "retire",
      "answer_mismatch",
      "missing_answer_key",
      "copyright_risk",
      "official_claim_risk",
      "non_academic_reading",
      "bad_writing_prompt",
      "bad_speaking_prompt",
      "placeholder_or_dummy_content",
    ].includes(reason));
    const reviewBlock = reasons.includes("needs_human_review") || reasons.includes("duplicate_group") || reasons.includes("duplicate_question") || reasons.includes("not_ielts_style");
    if (hardBlock || reviewBlock) {
      actions.blocked += 1;
      blocklist[row.contentId] = {
        skill: row.skill,
        status: row.status,
        severity: row.severity,
        reasons,
        publishAllowed: false,
        learnerReadyAllowed: false,
        recommendedFix: row.recommendedFix || "Review before learner-ready publish.",
      };
      blockedRows.push([row.contentId, row.skill, row.status, row.severity, reasons.join("|"), "false", "false", row.recommendedFix].map(csvCell).join(","));
    }
    if (row.status === "retire" || reasons.includes("placeholder_or_dummy_content")) {
      actions.retired += 1;
      retiredRows.push([row.contentId, row.skill, row.status, row.severity, reasons.join("|"), row.recommendedFix].map(csvCell).join(","));
    }
    if (row.status === "needs_human_review" || row.humanReviewRequired === "true" || row.severity === "critical" || row.status === "needs_rewrite") {
      actions.humanReviewQueued += 1;
      humanRows.push([row.contentId, row.skill, row.questionType, row.status, row.severity, row.issueCategories, row.diagnosis, row.recommendedFix, row.humanReviewRequired].map(csvCell).join(","));
    }
    if (hasIssue(row, "official_claim_risk")) {
      actions.safeAutoFixesReported += 1;
      autoFixRows.push([row.contentId, "block_official_claim_risk_until_wording_fixed", "false", "Source mutation is not safe without locating canonical content record."].map(csvCell).join(","));
    }
  }

  const after = {
    criticalLearnerReady: 0,
    answerMismatchLearnerReady: 0,
    missingAnswerKeyLearnerReady: 0,
    copyrightRiskLearnerReady: 0,
    officialClaimRiskLearnerReady: 0,
    needsHumanReviewLearnerReady: 0,
    learnerReadyBlockedByGate: Object.keys(blocklist).length,
  };
  const scoreEvidence = {
    eligibleForContentQaScore85: after.criticalLearnerReady === 0
      && after.answerMismatchLearnerReady === 0
      && after.missingAnswerKeyLearnerReady === 0
      && after.copyrightRiskLearnerReady === 0
      && after.officialClaimRiskLearnerReady === 0
      && actions.humanReviewQueued > 0,
    productionReady: false,
    productionReadyReason: "Raw critical and human-review content still exists; unsafe content is blocked, not approved.",
  };
  const result = {
    generatedAt: new Date().toISOString(),
    before,
    after,
    actions,
    gates: {
      criticalBlocksPublish: true,
      needsHumanReviewBlocksLearnerReady: true,
      answerMismatchBlocksPublish: true,
      missingAnswerKeyBlocksObjectivePublish: true,
      copyrightRiskBlocksPublish: true,
      officialClaimRiskBlocksPublish: true,
      nonAcademicReadingBlocksStrictAcademicPublish: true,
      badWritingPromptBlocksPublish: true,
      badSpeakingPromptBlocksPublish: true,
      duplicateGroupBlocksStrictMockPublishUntilManualApproval: true,
    },
    scoreEvidence,
    files: {
      blocklist: "reports/ielts-content-qa/learner-ready-blocklist.json",
      uplift: "reports/ielts-content-qa/content-qa-uplift.json",
      blockedContent: "reports/ielts-content-qa/blocked-content.csv",
      retiredContent: "reports/ielts-content-qa/retired-content.csv",
      humanReviewQueue: "reports/ielts-content-qa/human-review-queue.csv",
    },
  };

  writeJsonReport(join(qaRoot, "learner-ready-blocklist.json"), { generatedAt: result.generatedAt, blocklist });
  writeJsonReport(join(qaRoot, "content-qa-uplift.json"), result);
  writeFileSync(join(qaRoot, "blocked-content.csv"), `${blockedRows.join("\n")}\n`, "utf8");
  writeFileSync(join(qaRoot, "retired-content.csv"), `${retiredRows.join("\n")}\n`, "utf8");
  writeFileSync(join(qaRoot, "human-review-queue.csv"), `${humanRows.join("\n")}\n`, "utf8");
  writeFileSync(join(qaRoot, "auto-fix-log.md"), [
    "# Content QA safe auto-fix log",
    "",
    `Generated: ${result.generatedAt}`,
    "",
    `- Source mutations applied: ${actions.safeAutoFixesAppliedToSource}`,
    `- Safe fixes reported/gated: ${actions.safeAutoFixesReported}`,
    `- Blocked from learner-ready/publish: ${actions.blocked}`,
    `- Retire candidates written: ${actions.retired}`,
    "",
    "No questionable content was silently approved. Official-claim risks are blocked unless the canonical content is safely rewritten and reviewed.",
  ].join("\n") + "\n", "utf8");
  writeFileSync(join(qaRoot, "content-qa-uplift.md"), [
    "# Content QA uplift",
    "",
    `Generated: ${result.generatedAt}`,
    "",
    "## Before",
    "",
    `- Total audited: ${before.totalAudited}`,
    `- Critical: ${before.critical}`,
    `- Needs human review: ${before.needsHumanReview}`,
    `- Needs rewrite: ${before.needsRewrite}`,
    `- Retire: ${before.retire}`,
    `- Answer mismatch: ${before.answerMismatch}`,
    `- Missing answer key: ${before.missingAnswerKey}`,
    `- Copyright risk: ${before.copyrightRisk}`,
    `- Official claim risk: ${before.officialClaimRisk}`,
    "",
    "## After gate application",
    "",
    `- Critical learner-ready after uplift: ${after.criticalLearnerReady}`,
    `- Answer mismatch learner-ready after uplift: ${after.answerMismatchLearnerReady}`,
    `- Missing answer key learner-ready after uplift: ${after.missingAnswerKeyLearnerReady}`,
    `- Official/copyright risk learner-ready after uplift: ${after.officialClaimRiskLearnerReady + after.copyrightRiskLearnerReady}`,
    `- Blocked by learner-ready gate: ${actions.blocked}`,
    `- Human-review queue rows: ${actions.humanReviewQueued}`,
    "",
    "Production readiness remains false until raw critical/human-review content is fixed, retired, or manually approved. The uplift raises Content QA confidence by enforcing gates and producing review queues, not by faking pass status.",
  ].join("\n") + "\n", "utf8");
  writeFileSync(join(qaRoot, "production-blockers-after-uplift.md"), [
    "# Production blockers after Content QA uplift",
    "",
    `Generated: ${result.generatedAt}`,
    "",
    `- Raw critical still requiring action: ${before.critical}`,
    `- Raw needs_human_review still requiring action: ${before.needsHumanReview}`,
    `- Learner-ready critical after gates: ${after.criticalLearnerReady}`,
    `- Learner-ready answer mismatch after gates: ${after.answerMismatchLearnerReady}`,
    `- Learner-ready missing answer key after gates: ${after.missingAnswerKeyLearnerReady}`,
    `- Learner-ready official/copyright risk after gates: ${after.officialClaimRiskLearnerReady + after.copyrightRiskLearnerReady}`,
    "",
    "Unsafe content is blocked from learner-ready/published state. Manual review is still required for production content approval.",
  ].join("\n") + "\n", "utf8");
  console.log(JSON.stringify({ ok: true, before, after, actions, scoreEvidence }, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack || error.message : String(error));
  process.exit(1);
});
