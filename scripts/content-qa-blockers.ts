import { createReadStream, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { join } from "node:path";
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
    if (char === "\"" && quoted && next === "\"") {
      current += "\"";
      index += 1;
    } else if (char === "\"") {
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

function issueSet(value: string) {
  return new Set(value.split(/[|;]+/u).map((item) => item.trim()).filter(Boolean));
}

function hasIssue(row: CsvRow, names: string[]) {
  const issues = issueSet(row.issueCategories || "");
  return names.some((name) => issues.has(name) || row.diagnosis?.includes(name));
}

function csvEscape(value: unknown) {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, "\"\"")}"`;
}

async function* readRows() {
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

async function main() {
  ensureDir(qaRoot);
  const humanReview = [Object.keys({
    contentId: "", skill: "", questionType: "", status: "", severity: "", issueCategories: "", diagnosis: "", recommendedFix: "", humanReviewRequired: "",
  }).join(",")];
  const retireCandidates = [Object.keys({
    contentId: "", skill: "", questionType: "", status: "", severity: "", issueCategories: "", diagnosis: "", recommendedFix: "",
  }).join(",")];
  const blockedContent = [Object.keys({
    contentId: "", skill: "", status: "", severity: "", issueCategories: "", blockerType: "", recommendedFix: "",
  }).join(",")];

  const counts = {
    totalAudited: 0,
    critical: 0,
    criticalLearnerReadyRisk: 0,
    needsHumanReview: 0,
    needsRewrite: 0,
    retire: 0,
    needsFix: 0,
    answerMismatch: 0,
    missingAnswerKey: 0,
    copyrightRisk: 0,
    officialClaimRisk: 0,
    duplicateQuestion: 0,
    notIeltsStyle: 0,
    learnerReadyBlocked: 0,
  };
  const bySkill: Record<string, number> = {};
  const byIssue: Record<string, number> = {};

  for await (const row of readRows()) {
    counts.totalAudited += 1;
    bySkill[row.skill || "unknown"] = (bySkill[row.skill || "unknown"] || 0) + 1;
    for (const issue of issueSet(row.issueCategories || "")) byIssue[issue] = (byIssue[issue] || 0) + 1;

    const critical = row.severity === "critical";
    const needsHumanReview = row.status === "needs_human_review" || row.humanReviewRequired === "true";
    const needsRewrite = row.status === "needs_rewrite";
    const retire = row.status === "retire";
    const needsFix = row.status === "needs_fix";
    const answerMismatch = hasIssue(row, ["answer_mismatch"]);
    const missingAnswerKey = hasIssue(row, ["missing_answer_key"]);
    const copyrightRisk = hasIssue(row, ["copyright_risk"]);
    const officialClaimRisk = hasIssue(row, ["official_claim_risk"]);
    const duplicateQuestion = hasIssue(row, ["duplicate_question"]);
    const notIeltsStyle = hasIssue(row, ["not_ielts_style"]);
    if (critical) counts.critical += 1;
    if (critical && row.status !== "retire") counts.criticalLearnerReadyRisk += 1;
    if (needsHumanReview) counts.needsHumanReview += 1;
    if (needsRewrite) counts.needsRewrite += 1;
    if (retire) counts.retire += 1;
    if (needsFix) counts.needsFix += 1;
    if (answerMismatch) counts.answerMismatch += 1;
    if (missingAnswerKey) counts.missingAnswerKey += 1;
    if (copyrightRisk) counts.copyrightRisk += 1;
    if (officialClaimRisk) counts.officialClaimRisk += 1;
    if (duplicateQuestion) counts.duplicateQuestion += 1;
    if (notIeltsStyle) counts.notIeltsStyle += 1;

    const blockerTypes = [
      critical ? "critical_qa" : "",
      answerMismatch ? "answer_mismatch" : "",
      missingAnswerKey ? "missing_answer_key" : "",
      copyrightRisk ? "copyright_risk" : "",
      officialClaimRisk ? "official_claim_risk" : "",
      needsRewrite ? "needs_rewrite" : "",
      retire ? "retire" : "",
    ].filter(Boolean);
    if (blockerTypes.length) {
      counts.learnerReadyBlocked += 1;
      blockedContent.push([row.contentId, row.skill, row.status, row.severity, row.issueCategories, blockerTypes.join("|"), row.recommendedFix].map(csvEscape).join(","));
    }
    if (needsHumanReview || critical || needsRewrite) {
      humanReview.push([row.contentId, row.skill, row.questionType, row.status, row.severity, row.issueCategories, row.diagnosis, row.recommendedFix, row.humanReviewRequired].map(csvEscape).join(","));
    }
    if (critical || retire || copyrightRisk || officialClaimRisk || answerMismatch || missingAnswerKey) {
      retireCandidates.push([row.contentId, row.skill, row.questionType, row.status, row.severity, row.issueCategories, row.diagnosis, row.recommendedFix].map(csvEscape).join(","));
    }
  }

  const productionBlockers = {
    generatedAt: new Date().toISOString(),
    productionBlocked: counts.critical > 0 || counts.answerMismatch > 0 || counts.missingAnswerKey > 0 || counts.copyrightRisk > 0 || counts.officialClaimRisk > 0 || counts.needsRewrite > 0,
    betaRequiresWarning: counts.needsHumanReview > 0 || counts.needsFix > 0,
    counts,
    bySkill,
    byIssue,
    policy: {
      critical: "block learner-ready production until fixed, retired, or explicitly blocked",
      needs_human_review: "may be beta-visible only with clear Beta / Unreviewed label; never production-ready",
      copyright_or_official_risk: "block by default",
      answer_mismatch_or_missing_answer_key: "block objective Reading/Listening publish",
    },
  };
  writeJsonReport(join(qaRoot, "blocker-summary.json"), productionBlockers);
  writeFileSync(join(qaRoot, "human-review-queue.csv"), `${humanReview.join("\n")}\n`, "utf8");
  writeFileSync(join(qaRoot, "retire-candidates.csv"), `${retireCandidates.join("\n")}\n`, "utf8");
  writeFileSync(join(qaRoot, "blocked-content.csv"), `${blockedContent.join("\n")}\n`, "utf8");
  writeFileSync(join(qaRoot, "production-blockers.md"), [
    "# Content QA production blockers",
    "",
    `Generated: ${productionBlockers.generatedAt}`,
    "",
    `- Total audited: ${counts.totalAudited}`,
    `- Critical: ${counts.critical}`,
    `- Critical learner-ready risk: ${counts.criticalLearnerReadyRisk}`,
    `- Needs human review: ${counts.needsHumanReview}`,
    `- Needs rewrite: ${counts.needsRewrite}`,
    `- Retire: ${counts.retire}`,
    `- Answer mismatch: ${counts.answerMismatch}`,
    `- Missing answer key: ${counts.missingAnswerKey}`,
    `- Copyright risk: ${counts.copyrightRisk}`,
    `- Official claim risk: ${counts.officialClaimRisk}`,
    "",
    "Production-ready remains false until critical/legal/answer-key blockers are fixed, retired, or explicitly blocked from learner-ready content.",
  ].join("\n") + "\n", "utf8");
  console.log(JSON.stringify({ ok: true, report: "reports/ielts-content-qa/blocker-summary.json", counts }, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack || error.message : String(error));
  process.exit(1);
});
