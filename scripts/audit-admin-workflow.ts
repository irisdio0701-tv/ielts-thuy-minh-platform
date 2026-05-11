import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { AuditCheck, reportPaths, writeJsonReport, writeMarkdownReport } from "./lib/productionAuditUtils";

function read(relativePath: string) {
  try {
    return readFileSync(join(process.cwd(), relativePath), "utf8");
  } catch {
    return "";
  }
}

function checkPage(name: string, file: string, patterns: string[], message: string): AuditCheck {
  const exists = existsSync(join(process.cwd(), file));
  const content = read(file);
  const missing = patterns.filter((pattern) => !content.includes(pattern));
  return {
    name,
    status: !exists ? "blocked" : missing.length ? "warning" : "pass",
    message: !exists ? `${file} is missing.` : missing.length ? `${message} Missing: ${missing.join(", ")}` : message,
    productionBlocker: !exists,
    evidence: { file, missing },
  };
}

function main() {
  const checks: AuditCheck[] = [
    checkPage(
      "Production readiness page",
      "src/app/admin/production-readiness/page.tsx",
      ["localChecksPassed", "productionReady", "credentialBlocked", "AUTH_SECRET", "Storage", "Monitoring"],
      "Admin can see release, credential, storage, and monitoring readiness.",
    ),
    checkPage(
      "Content audit page",
      "src/app/admin/content-audit/page.tsx",
      ["summary.md", "critical-issues.md", "too large to load during page render"],
      "Admin content audit uses lightweight bounded reports.",
    ),
    checkPage(
      "Mock tests page",
      "src/app/admin/mock-tests/page.tsx",
      ["Staged Academic Mocks", "pending_tts", "learner-visible", "validator"],
      "Admin mock page separates staged safety and validator state.",
    ),
    checkPage(
      "Listening audio page",
      "src/app/admin/listening-audio/page.tsx",
      ["admin-audio-dashboard", "Audio status filter", "Learner-ready filter"],
      "Admin audio dashboard exposes production audio filters.",
    ),
    checkPage(
      "Monitoring page",
      "src/app/admin/monitoring/page.tsx",
      ["Required events", "External sink", "Missing events"],
      "Admin monitoring page exposes event coverage and external sink status.",
    ),
    checkPage(
      "Storage page",
      "src/app/admin/storage/page.tsx",
      ["Production Asset Storage", "signed", "Secrets"],
      "Admin storage page exposes provider readiness and secure upload policy.",
    ),
  ];
  const paths = reportPaths("admin-workflow", "summary.md", "admin-workflow-audit.json");
  writeMarkdownReport(paths.markdown, "Admin workflow audit", checks);
  writeJsonReport(paths.json, { generatedAt: new Date().toISOString(), checks, productionReadyForOperations: checks.every((item) => item.status === "pass") });
  console.log(`Admin workflow audit written to ${paths.markdown}`);
}

main();
