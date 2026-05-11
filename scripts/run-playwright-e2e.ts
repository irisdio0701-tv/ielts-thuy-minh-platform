import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { reportPaths, writeJsonReport } from "./lib/productionAuditUtils";

function loadDotEnvForPlaywrightWebServer() {
  try {
    const content = readFileSync(".env", "utf8");
    for (const line of content.split(/\r?\n/u)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
      const index = trimmed.indexOf("=");
      const key = trimmed.slice(0, index).trim();
      const value = trimmed.slice(index + 1).trim().replace(/^['"]|['"]$/g, "");
      if (key && process.env[key] === undefined) process.env[key] = value;
    }
  } catch {
    // Playwright/spec-level checks will surface missing env when it matters.
  }
}

function tail(value: string, max = 8000) {
  return value.length > max ? value.slice(value.length - max) : value;
}

function parsePlaywrightCounts(output: string) {
  const passedMatch = output.match(/(\d+)\s+passed/iu);
  const failedMatch = output.match(/(\d+)\s+failed/iu);
  const skippedMatch = output.match(/(\d+)\s+skipped/iu);
  const passed = passedMatch ? Number(passedMatch[1]) : 0;
  const failed = failedMatch ? Number(failedMatch[1]) : 0;
  const skipped = skippedMatch ? Number(skippedMatch[1]) : 0;
  const runningMatch = output.match(/Running\s+(\d+)\s+tests?/iu);
  const total = runningMatch ? Number(runningMatch[1]) : passed + failed + skipped;
  return { total, passed, failed, skipped };
}

function main() {
  loadDotEnvForPlaywrightWebServer();
  const started = Date.now();
  const paths = reportPaths("e2e", "summary.md", "summary.json");
  try {
    const output = execFileSync("npx playwright test", {
      cwd: process.cwd(),
      encoding: "utf8",
      shell: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    const durationMs = Date.now() - started;
    const counts = parsePlaywrightCounts(output);
    writeFileSync(paths.markdown, `# Browser E2E summary\n\nGenerated: ${new Date().toISOString()}\n\nStatus: pass\n\nDuration: ${durationMs} ms\n\n\`\`\`text\n${tail(output)}\n\`\`\`\n`, "utf8");
    writeJsonReport(paths.json, { generatedAt: new Date().toISOString(), status: "pass", durationMs, ...counts, outputTail: tail(output) });
    console.log(`Browser E2E summary written to ${paths.markdown}`);
  } catch (error: any) {
    const durationMs = Date.now() - started;
    const output = `${error?.stdout || ""}\n${error?.stderr || ""}\n${error?.message || String(error)}`;
    const counts = parsePlaywrightCounts(output);
    const envBlocked = /Executable doesn't exist|install|browser|download/i.test(output);
    const status = envBlocked ? "blocked" : "fail";
    writeFileSync(paths.markdown, `# Browser E2E summary\n\nGenerated: ${new Date().toISOString()}\n\nStatus: ${status}\n\nDuration: ${durationMs} ms\n\n\`\`\`text\n${tail(output)}\n\`\`\`\n`, "utf8");
    writeFileSync(`${paths.base}/failures.md`, `# Browser E2E failures\n\nStatus: ${status}\n\n\`\`\`text\n${tail(output, 12000)}\n\`\`\`\n`, "utf8");
    writeJsonReport(paths.json, { generatedAt: new Date().toISOString(), status, durationMs, ...counts, outputTail: tail(output) });
    console.log(`Browser E2E ${status}; report written to ${paths.markdown}`);
    process.exit(1);
  }
}

main();
