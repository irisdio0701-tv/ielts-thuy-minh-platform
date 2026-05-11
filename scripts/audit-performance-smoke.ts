import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { AuditCheck, reportPaths, writeJsonReport, writeMarkdownReport } from "./lib/productionAuditUtils";

function read(path: string) {
  try {
    return readFileSync(join(process.cwd(), path), "utf8");
  } catch {
    return "";
  }
}

function size(path: string) {
  try {
    return statSync(join(process.cwd(), path)).size;
  } catch {
    return 0;
  }
}

function main() {
  const checks: AuditCheck[] = [];
  const targets = [
    { name: "Mock-test hub", path: "src/modules/mock-test/mockTestDb.ts", patterns: ["take: 20", "validateMockTestForPublish"] },
    { name: "Teacher review queue", path: "src/modules/review/teacherReviewDb.ts", patterns: ["pageSize", "take:", "items.slice(start"] },
    { name: "Admin listening dashboard", path: "src/modules/listening/listeningAudioQa.ts", patterns: ["limit", "page", "slice(start"] },
    { name: "Question bank search", path: "src/modules/question-bank/ieltsQuestionBank.ts", patterns: ["pageSize", "slice", "getImportedQuestionBankPageFromShards"] },
    { name: "Admin content audit page", path: "src/app/admin/content-audit/page.tsx", patterns: ["summary.md", "critical-issues.md"] },
    { name: "Mock export", path: "scripts/export-mock-tests.ts", patterns: ["limit", "take:", "slice(0", "learner-preview"] },
  ];
  for (const target of targets) {
    const content = read(target.path);
    const missing = target.patterns.filter((pattern) => !content.includes(pattern));
    checks.push({
      name: target.name,
      status: missing.length ? "warning" : "pass",
      message: missing.length ? `Missing smoke patterns: ${missing.join(", ")}` : "Bounded/paginated or report-light pattern detected.",
      productionBlocker: false,
      evidence: { path: target.path },
    });
  }

  const giantAuditJson = size("reports/ielts-content-qa/question-audit.json");
  const adminAuditPage = read("src/app/admin/content-audit/page.tsx");
  const loadsGiantAudit = adminAuditPage.includes("question-audit.json");
  checks.push({
    name: "Content audit giant JSON not loaded by admin page",
    status: loadsGiantAudit ? "warning" : "pass",
    message: loadsGiantAudit
      ? `question-audit.json exists (${giantAuditJson} bytes). Admin page references it; keep this route admin-only and prefer summary files for default view.`
      : giantAuditJson ? `question-audit.json exists (${giantAuditJson} bytes) but admin page uses lightweight summaries.` : "No giant audit JSON detected.",
    productionBlocker: false,
  });

  const output = { generatedAt: new Date().toISOString(), checks };
  const paths = reportPaths("performance", "summary.md", "performance-smoke.json");
  writeMarkdownReport(paths.markdown, "Performance smoke audit", checks);
  writeJsonReport(paths.json, output);
  writeMarkdownReport(`${paths.base}/blockers.md`, "Performance blockers", checks.filter((check) => check.status === "fail" || check.productionBlocker));
  console.log(`Performance smoke audit written to ${paths.markdown}`);
}

main();
