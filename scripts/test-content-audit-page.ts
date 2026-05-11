import { readFileSync } from "node:fs";
import { join } from "node:path";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function read(relativePath: string) {
  return readFileSync(join(process.cwd(), relativePath), "utf8");
}

function main() {
  const page = read("src/app/admin/content-audit/page.tsx");
  assert(page.includes("summary.md"), "Admin content audit page should use lightweight summary.md.");
  assert(page.includes("critical-issues.md"), "Admin content audit page should use bounded critical issue preview.");
  assert(!page.includes("question-audit.json"), "Admin content audit page must not reference the giant question-audit JSON by default.");
  assert(!page.includes("question-audit.csv"), "Admin content audit page must not reference the giant question-audit CSV by default.");
  assert(page.includes("too large to load during page render"), "Admin content audit page should explain why full reports are offline.");
  console.log("Content audit page performance test passed");
}

main();
