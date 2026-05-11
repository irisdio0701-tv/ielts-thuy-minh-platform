import { join } from "node:path";
import { existsSync } from "node:fs";
import { prisma } from "../src/lib/prisma";
import {
  AuditCheck,
  checkWritableDirectory,
  envPresent,
  loadDotEnv,
  maskedEnvStatus,
  reportPaths,
  runTool,
  writeJsonReport,
  writeMarkdownReport,
} from "./lib/productionAuditUtils";

loadDotEnv();

async function main() {
  const checks: AuditCheck[] = [];
  const node = runTool("node", ["--version"]);
  checks.push({ name: "Node.js", status: node.ok ? "pass" : "fail", message: node.ok ? node.output : "Node is unavailable.", productionBlocker: !node.ok });

  const npm = runTool("npm", ["--version"]);
  checks.push({ name: "npm", status: npm.ok ? "pass" : "fail", message: npm.ok ? npm.output : "npm is unavailable.", productionBlocker: !npm.ok });

  const git = runTool("git", ["--version"]);
  const commonGitPaths = [
    "D:\\Git\\cmd\\git.exe",
    "D:\\Git\\bin\\git.exe",
    "C:\\Program Files\\Git\\cmd\\git.exe",
    "C:\\Program Files\\Git\\bin\\git.exe",
    "C:\\Program Files (x86)\\Git\\cmd\\git.exe",
  ];
  const detectedGitPath = commonGitPaths.find((candidate) => existsSync(candidate)) || null;
  const detectedGitVersion = !git.ok && detectedGitPath ? runTool(detectedGitPath, ["--version"]) : null;
  const gitAvailable = git.ok || Boolean(detectedGitVersion?.ok);
  const gitVersion = git.ok ? git.output : detectedGitVersion?.ok ? detectedGitVersion.output : null;
  checks.push({
    name: "Git availability",
    status: gitAvailable ? "pass" : "warning",
    message: gitAvailable
      ? gitVersion || "Git is available."
      : detectedGitPath
        ? `Git exists at ${detectedGitPath}, but it is not available in PATH.`
        : "Git is not available in PATH on this machine.",
    productionBlocker: false,
    nextAction: gitAvailable
      ? undefined
      : "Install Git for Windows if missing, add the detected Git cmd folder to PATH, restart the terminal/Codex shell, then rerun git --version and npm run doctor.",
    evidence: { gitAvailable, gitPath: git.ok ? null : detectedGitPath, fixPath: detectedGitPath ? join(detectedGitPath, "..") : "C:\\Program Files\\Git\\cmd" },
  });
  const gitDiagnostic = {
    gitAvailable,
    gitVersion,
    gitPath: detectedGitPath,
    windowsFixInstructions: [
      "Install Git for Windows if missing.",
      `Add ${detectedGitPath ? join(detectedGitPath, "..") : "C:\\Program Files\\Git\\cmd"} to PATH.`,
      "Restart terminal/Codex shell.",
      "Rerun git --version.",
      "Rerun npm run doctor.",
    ],
  };

  const prismaCli = runTool("npx", ["prisma", "--version"]);
  checks.push({ name: "Prisma CLI", status: prismaCli.ok ? "pass" : "fail", message: prismaCli.ok ? "Prisma CLI responded." : prismaCli.output, productionBlocker: !prismaCli.ok });

  let playwrightStatus: AuditCheck["status"] = "pass";
  let playwrightMessage = "@playwright/test is installed.";
  try {
    require.resolve("@playwright/test");
  } catch {
    playwrightStatus = "blocked";
    playwrightMessage = "@playwright/test is not installed.";
  }
  checks.push({ name: "Playwright package", status: playwrightStatus, message: playwrightMessage, productionBlocker: playwrightStatus !== "pass" });

  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.push({ name: "Database connectivity", status: "pass", message: "Prisma query succeeded.", productionBlocker: false });
  } catch (error) {
    checks.push({ name: "Database connectivity", status: "fail", message: error instanceof Error ? error.message : String(error), productionBlocker: true });
  }

  checks.push({
    name: "Reports directory writable",
    status: checkWritableDirectory(join(process.cwd(), "reports")) ? "pass" : "fail",
    message: "reports/ must be writable for audits and release verification.",
    productionBlocker: false,
  });
  checks.push({
    name: "Public audio directory writable",
    status: checkWritableDirectory(join(process.cwd(), "public", "audio")) ? "pass" : "warning",
    message: "public/audio write access checked for local audio workflows.",
    productionBlocker: false,
  });

  const envGroups = [
    { name: "DATABASE_URL", names: ["DATABASE_URL"], blocker: true },
    { name: "Auth/session secret", names: ["AUTH_SECRET", "NEXTAUTH_SECRET", "SESSION_SECRET", "JWT_SECRET"], blocker: true },
    { name: "OpenAI/AI key", names: ["OPENAI_API_KEY"], blocker: false },
    { name: "TTS provider config", names: ["OPENAI_API_KEY_TTS", "TTS_API_KEY", "OPENAI_API_KEY"], blocker: false },
    { name: "Storage config", names: ["S3_BUCKET", "AWS_BUCKET", "STORAGE_BUCKET", "R2_BUCKET"], blocker: false },
    { name: "App base URL", names: ["NEXT_PUBLIC_APP_URL", "APP_BASE_URL"], blocker: false },
    { name: "Monitoring DSN/key", names: ["SENTRY_DSN", "MONITORING_DSN", "LOGTAIL_TOKEN"], blocker: false },
  ];
  for (const group of envGroups) {
    const present = envPresent(group.names);
    checks.push({
      name: group.name,
      status: present ? "pass" : group.blocker ? "blocked" : "warning",
      message: present ? "Configured." : "Missing or empty.",
      productionBlocker: group.blocker && !present,
      evidence: maskedEnvStatus(group.names),
    });
  }

  const paths = reportPaths("doctor", "summary.md", "doctor.json");
  writeMarkdownReport(paths.markdown, "Doctor diagnostics", checks, [
    "## Git PATH fix for Windows",
    "",
    ...gitDiagnostic.windowsFixInstructions.map((step, index) => `${index + 1}. ${step}`),
  ]);
  writeJsonReport(paths.json, { generatedAt: new Date().toISOString(), git: gitDiagnostic, checks });
  await prisma.$disconnect();
  console.log(`Doctor diagnostics written to ${paths.markdown}`);
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
