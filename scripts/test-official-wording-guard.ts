import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const targets = [
  "src/app/page.tsx",
  "src/app/ielts-general-online/page.tsx",
  "src/components/AppShell.tsx",
  "src/components/SkillPracticePage.tsx",
  "src/app/practice",
  "src/app/mock-test",
];

function filesIn(target: string): string[] {
  const full = path.join(root, target);
  if (!fs.existsSync(full)) return [];
  const stat = fs.statSync(full);
  if (stat.isFile()) return [full];
  return fs.readdirSync(full, { withFileTypes: true }).flatMap((entry) => {
    const child = path.join(target, entry.name);
    if (entry.isDirectory()) return filesIn(child);
    return /\.(tsx?|md|json)$/u.test(entry.name) ? [path.join(root, child)] : [];
  });
}

const allowedNegative = /not\s+(?:an\s+)?official|no\s+official|never\s+claim|non-official/iu;
const violations: string[] = [];
for (const file of targets.flatMap(filesIn)) {
  const text = fs.readFileSync(file, "utf8");
  text.split(/\r?\n/u).forEach((line, index) => {
    if (!/official/iu.test(line)) return;
    if (allowedNegative.test(line)) return;
    violations.push(`${path.relative(root, file)}:${index + 1}: ${line.trim()}`);
  });
}

if (violations.length) {
  console.error("Risky non-disclaimer official wording found:");
  console.error(violations.join("\n"));
  process.exit(1);
}

console.log(`Official wording guard passed across ${targets.length} learner-facing targets.`);