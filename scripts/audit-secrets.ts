import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const allowedDirs = ["src", "scripts", "docs", "prisma", "public"];
const extraFiles = [".env.example", "package.json"];
const ignoredDirectories = new Set(["node_modules", ".next", ".git", "generated"]);

type Finding = {
  file: string;
  issue: string;
};

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (ignoredDirectories.has(name)) return [];
    const fullPath = path.join(dir, name);
    const stats = statSync(fullPath);
    if (stats.isDirectory()) return walk(fullPath);
    return /\.(ts|tsx|js|jsx|json|md|prisma|env|example|webmanifest|css)$/i.test(name) ? [fullPath] : [];
  });
}

const files = [
  ...allowedDirs.flatMap((dir) => walk(path.join(root, dir))),
  ...extraFiles.map((file) => path.join(root, file)),
].filter((file, index, all) => all.indexOf(file) === index);

const findings: Finding[] = [];

for (const file of files) {
  const relative = path.relative(root, file).replace(/\\/g, "/");
  const text = readFileSync(file, "utf8");

  if (relative !== "scripts/audit-secrets.ts" && /NEXT_PUBLIC_OPENAI_API_KEY/i.test(text)) {
    findings.push({ file: relative, issue: "OpenAI API key must never be exposed through NEXT_PUBLIC_*." });
  }

  if (/\bsk-[A-Za-z0-9_-]{20,}\b/.test(text)) {
    findings.push({ file: relative, issue: "Possible OpenAI-style secret key committed to source." });
  }

  if (/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/.test(text)) {
    findings.push({ file: relative, issue: "Possible AWS access key committed to source." });
  }
}

if (findings.length) {
  console.error(JSON.stringify({ ok: false, findings }, null, 2));
  process.exit(1);
}

console.log(JSON.stringify({ ok: true, checkedFiles: files.length, policy: "No public OpenAI key or obvious provider secrets detected." }, null, 2));
