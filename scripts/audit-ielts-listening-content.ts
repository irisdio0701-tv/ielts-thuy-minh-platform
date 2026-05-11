import fs from "node:fs";
import path from "node:path";

type AuditEntry = {
  id: string;
  skill: string;
  classification: string;
  confidence: number;
  reasons: string[];
  missingFields: string[];
};

type AuditReport = {
  generatedAt: string;
  totalScanned: number;
  entries: AuditEntry[];
};

const root = process.cwd();
const reportsRoot = path.join(root, "reports");
const sourcePath = path.join(reportsRoot, "ielts-content-audit.json");
const jsonPath = path.join(reportsRoot, "listening-ielts-content-audit.json");
const csvPath = path.join(reportsRoot, "listening-ielts-content-audit.csv");

function readJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
}

function csvEscape(value: unknown) {
  const text = Array.isArray(value) ? value.join("; ") : String(value ?? "");
  return `"${text.replace(/"/gu, '""')}"`;
}

function main() {
  if (!fs.existsSync(sourcePath)) {
    throw new Error(`Run content:audit:ielts first. Missing source report: ${sourcePath}`);
  }

  const source = readJson<AuditReport>(sourcePath);
  const entries = source.entries.filter((entry) => entry.skill === "listening");
  const byClassification: Record<string, number> = {};
  for (const entry of entries) byClassification[entry.classification] = (byClassification[entry.classification] ?? 0) + 1;

  fs.writeFileSync(jsonPath, JSON.stringify({
    generatedAt: new Date().toISOString(),
    sourceAudit: sourcePath,
    policy: "IELTS_LISTENING_STRICT_AUDIT_V1",
    totalScanned: entries.length,
    summary: { byClassification },
    entries,
  }, null, 2) + "\n", "utf8");

  const rows = [["id", "classification", "confidence", "reasons", "missingFields"].join(",")];
  for (const entry of entries) {
    rows.push([
      entry.id,
      entry.classification,
      entry.confidence.toFixed(2),
      entry.reasons,
      entry.missingFields,
    ].map(csvEscape).join(","));
  }
  fs.writeFileSync(csvPath, rows.join("\n") + "\n", "utf8");

  console.log(JSON.stringify({
    totalScanned: entries.length,
    byClassification,
    jsonPath,
    csvPath,
  }, null, 2));
}

main();
