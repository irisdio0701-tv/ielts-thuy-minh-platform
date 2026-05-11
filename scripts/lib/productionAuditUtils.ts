import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { accessSync, constants, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export type AuditStatus = "pass" | "warning" | "fail" | "blocked";

export type AuditCheck = {
  name: string;
  status: AuditStatus;
  message: string;
  evidence?: unknown;
  productionBlocker?: boolean;
  nextAction?: string;
};

export function ensureDir(path: string) {
  mkdirSync(path, { recursive: true });
}

export function writeJsonReport(path: string, value: unknown) {
  ensureDir(dirname(path));
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

export function writeMarkdownReport(path: string, title: string, checks: AuditCheck[], extra: string[] = []) {
  ensureDir(dirname(path));
  const lines = [
    `# ${title}`,
    "",
    `Generated: ${new Date().toISOString()}`,
    "",
    "## Summary",
    "",
    `- Pass: ${checks.filter((check) => check.status === "pass").length}`,
    `- Warning: ${checks.filter((check) => check.status === "warning").length}`,
    `- Blocked: ${checks.filter((check) => check.status === "blocked").length}`,
    `- Fail: ${checks.filter((check) => check.status === "fail").length}`,
    "",
    "## Checks",
    "",
    ...checks.flatMap((check) => [
      `### ${check.name}`,
      "",
      `- Status: ${check.status}`,
      `- Production blocker: ${check.productionBlocker ? "yes" : "no"}`,
      `- Message: ${check.message}`,
      check.nextAction ? `- Next action: ${check.nextAction}` : "- Next action: none",
      "",
    ]),
    ...extra,
  ];
  writeFileSync(path, `${lines.join("\n")}\n`, "utf8");
}

export function runTool(command: string, args: string[] = []) {
  const fullCommand = [command, ...args].join(" ");
  try {
    return {
      ok: true,
      output: execFileSync(fullCommand, { encoding: "utf8", shell: true, stdio: ["ignore", "pipe", "pipe"] }).trim(),
    };
  } catch (error) {
    if (process.platform === "win32" && !command.endsWith(".cmd") && !command.endsWith(".exe")) {
      try {
        return {
          ok: true,
          output: execFileSync([`${command}.cmd`, ...args].join(" "), { encoding: "utf8", shell: true, stdio: ["ignore", "pipe", "pipe"] }).trim(),
        };
      } catch {
        // Return the original error below so the report points at the requested command.
      }
    }
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, output: message };
  }
}

export function loadDotEnv() {
  const externallyProvided = new Set(Object.keys(process.env));
  const envPaths = [".env", ".env.local", ".env.production.local"].map((file) => join(process.cwd(), file));
  for (const envPath of envPaths) {
    if (!existsSync(envPath)) continue;
    const content = readFileSync(envPath, "utf8");
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
      const index = trimmed.indexOf("=");
      const key = trimmed.slice(0, index).trim();
      const raw = trimmed.slice(index + 1).trim();
      const value = raw.replace(/^['"]|['"]$/g, "");
      if (!key || externallyProvided.has(key)) continue;
      process.env[key] = value;
    }
  }
}

export function envPresent(names: string[]) {
  return names.some((name) => Boolean(process.env[name]?.trim()));
}

export function maskedEnvStatus(names: string[]) {
  return names.map((name) => ({
    name,
    present: Boolean(process.env[name]?.trim()),
    masked: process.env[name]?.trim() ? "***present***" : "missing",
  }));
}

export function isPlaceholderLikeSecret(value: string | undefined | null) {
  if (!value) return true;
  const normalized = value.trim().toLowerCase();
  return (
    normalized.length < 32 ||
    normalized.includes("replace-with") ||
    normalized.includes("change-me") ||
    normalized.includes("placeholder") ||
    normalized.includes("development-only") ||
    normalized.includes("secret-do-not-use") ||
    normalized === "secret"
  );
}

export function estimateSecretEntropyBits(value: string | undefined | null) {
  if (!value) return 0;
  const trimmed = value.trim();
  let alphabet = 0;
  if (/[a-z]/.test(trimmed)) alphabet += 26;
  if (/[A-Z]/.test(trimmed)) alphabet += 26;
  if (/[0-9]/.test(trimmed)) alphabet += 10;
  if (/[-_]/.test(trimmed)) alphabet += 2;
  if (/[^a-zA-Z0-9\-_]/.test(trimmed)) alphabet += 33;
  if (!alphabet) return 0;
  return Math.round(trimmed.length * Math.log2(alphabet));
}

export function validateSecretStrength(value: string | undefined | null) {
  const present = Boolean(value?.trim());
  const length = value?.trim().length ?? 0;
  const entropyBits = estimateSecretEntropyBits(value);
  const repeatedPattern = present ? /^(.{1,8})\1{3,}$/u.test(value!.trim()) : false;
  const strong = present && !isPlaceholderLikeSecret(value) && length >= 32 && entropyBits >= 160 && !repeatedPattern;
  return {
    present,
    length,
    entropyBits,
    strong,
    weakReason: !present
      ? "missing"
      : isPlaceholderLikeSecret(value)
        ? "placeholder_or_too_short"
        : repeatedPattern
          ? "repeated_pattern"
          : entropyBits < 160
            ? "low_entropy"
        : length < 32
          ? "too_short"
          : null,
    fixCommand: "node -e \"console.log(require('crypto').randomBytes(32).toString('base64url'))\"",
  };
}

export function publicSecretLeakNames(env: Record<string, string | undefined> = process.env) {
  return Object.keys(env)
    .filter((name) => name.startsWith("NEXT_PUBLIC_"))
    .filter((name) => /SECRET|TOKEN|KEY|PASSWORD|PRIVATE|CREDENTIAL/i.test(name))
    .filter((name) => Boolean(env[name]?.trim()));
}

export function generateReportId(prefix: string) {
  return `${prefix}-${Date.now()}-${randomBytes(4).toString("hex")}`;
}

export function checkWritableDirectory(directory: string) {
  try {
    ensureDir(directory);
    accessSync(directory, constants.W_OK);
    const testPath = join(directory, `.codex-write-test-${Date.now()}`);
    writeFileSync(testPath, "ok", "utf8");
    rmSync(testPath, { force: true });
    return true;
  } catch {
    return false;
  }
}

export function reportPaths(folder: string, markdownName = "summary.md", jsonName = "summary.json") {
  const base = join(process.cwd(), "reports", folder);
  ensureDir(base);
  return {
    base,
    markdown: join(base, markdownName),
    json: join(base, jsonName),
  };
}

export function safeReadJson<T = any>(path: string, fallback: T): T {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as T;
  } catch {
    return fallback;
  }
}
