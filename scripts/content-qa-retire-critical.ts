import { createReadStream, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { join } from "node:path";
import { ensureDir, writeJsonReport } from "./lib/productionAuditUtils";

const qaRoot = join(process.cwd(), "reports", "ielts-content-qa");
const csvPath = join(qaRoot, "question-audit.csv");
const confirmToken = "RETIRE_CRITICAL_QA_CONTENT";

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

function csvEscape(value: unknown) {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, "\"\"")}"`;
}

async function main() {
  ensureDir(qaRoot);
  const apply = process.argv.includes("--apply");
  const dryRun = process.argv.includes("--dry-run") || !apply;
  const confirmed = process.argv.includes("--confirm") && process.argv.includes(confirmToken);
  if (apply && !confirmed) {
    throw new Error(`Refusing to apply critical QA blocklist without --confirm ${confirmToken}`);
  }

  const rl = createInterface({ input: createReadStream(csvPath, "utf8"), crlfDelay: Infinity });
  let headers: string[] | null = null;
  const rows = ["contentId,skill,questionType,status,severity,issueCategories,action,reason"];
  let total = 0;
  for await (const line of rl) {
    if (!headers) {
      headers = parseCsvLine(line);
      continue;
    }
    if (!line.trim()) continue;
    const values = parseCsvLine(line);
    const row: Record<string, string> = {};
    headers.forEach((header, index) => { row[header] = values[index] || ""; });
    const issueCategories = row.issueCategories || "";
    const critical = row.severity === "critical";
    const hardRisk = /answer_mismatch|missing_answer_key|copyright_risk|official_claim_risk/u.test(issueCategories);
    if (!critical && !hardRisk && row.status !== "retire" && row.status !== "needs_rewrite") continue;
    total += 1;
    rows.push([
      row.contentId,
      row.skill,
      row.questionType,
      row.status,
      row.severity,
      issueCategories,
      apply ? "blocked_from_learner_ready" : "dry_run_block_candidate",
      critical ? "critical_qa" : hardRisk ? "hard_publish_risk" : row.status,
    ].map(csvEscape).join(","));
  }
  const result = {
    generatedAt: new Date().toISOString(),
    dryRun,
    applied: apply,
    confirmationRequired: confirmToken,
    retiredOrBlockedCount: total,
    sourceContentDeleted: false,
    qaStatusChangedToPass: false,
    output: apply ? "reports/ielts-content-qa/retired-critical.csv" : "reports/ielts-content-qa/retire-critical-dry-run.csv",
  };
  const csvName = apply ? "retired-critical.csv" : "retire-critical-dry-run.csv";
  writeFileSync(join(qaRoot, csvName), `${rows.join("\n")}\n`, "utf8");
  if (apply) writeJsonReport(join(qaRoot, "critical-blocklist.json"), result);
  writeJsonReport(join(qaRoot, apply ? "retire-critical-result.json" : "retire-critical-dry-run.json"), result);
  console.log(JSON.stringify({ ok: true, ...result }, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack || error.message : String(error));
  process.exit(1);
});
