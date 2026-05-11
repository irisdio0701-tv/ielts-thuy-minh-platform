import { environmentRequirements, validateEnvironment } from "../src/modules/stages12to20/opsData";
import { existsSync, readFileSync } from "node:fs";

function readEnvFile(path: string) {
  if (!existsSync(path)) return {};
  const lines = readFileSync(path, "utf8").split(/\r?\n/);
  const out: Record<string, string> = {};
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const [key, ...rest] = trimmed.split("=");
    out[key] = rest.join("=").replace(/^"|"$/g, "");
  }
  return out;
}

const mergedEnv = { ...readEnvFile(".env.example"), ...readEnvFile(".env"), ...process.env };
const result = validateEnvironment(mergedEnv);
const strict = process.argv.includes("--strict") || process.env.APP_ENV === "production";
console.log(JSON.stringify({ checked: environmentRequirements.length, strict, ...result }, null, 2));
if (!result.ok && strict) {
  console.error("Production environment check failed. Add the missing variables to the deployment environment before release.");
  process.exit(1);
}
