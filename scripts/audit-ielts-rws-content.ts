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
const jsonPath = path.join(reportsRoot, "rws-ielts-content-audit.json");
const csvPath = path.join(reportsRoot, "rws-ielts-content-audit.csv");

function readJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
}

function writeJson(filePath: string, data: unknown) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + "\n", "utf8");
}

function csvEscape(value: unknown) {
  const text = Array.isArray(value) ? value.join("; ") : String(value ?? "");
  return `"${text.replace(/"/gu, '""')}"`;
}

function summarize(entries: AuditEntry[]) {
  const bySkill: Record<string, number> = { reading: 0, writing: 0, speaking: 0 };
  const byClassification: Record<string, number> = {};
  for (const entry of entries) {
    bySkill[entry.skill] = (bySkill[entry.skill] ?? 0) + 1;
    byClassification[entry.classification] = (byClassification[entry.classification] ?? 0) + 1;
  }
  return { bySkill, byClassification };
}

function main() {
  if (!fs.existsSync(sourcePath)) {
    throw new Error(`Run content:audit:ielts first. Missing source report: ${sourcePath}`);
  }

  const source = readJson<AuditReport>(sourcePath);
  const entries = source.entries.filter((entry) => ["reading", "writing", "speaking"].includes(entry.skill));
  const summary = summarize(entries);

  writeJson(jsonPath, {
    generatedAt: new Date().toISOString(),
    sourceAudit: sourcePath,
    policy: "IELTS_RWS_STRICT_AUDIT_V1",
    totalScanned: entries.length,
    summary,
    entries,
  });

  const headers = ["id", "skill", "classification", "confidence", "reasons", "missingFields"];
  const rows = [headers.join(",")];
  for (const entry of entries) {
    rows.push([
      entry.id,
      entry.skill,
      entry.classification,
      entry.confidence.toFixed(2),
      entry.reasons,
      entry.missingFields,
    ].map(csvEscape).join(","));
  }
  fs.writeFileSync(csvPath, rows.join("\n") + "\n", "utf8");

  console.log(JSON.stringify({
    totalScanned: entries.length,
    bySkill: summary.bySkill,
    byClassification: summary.byClassification,
    jsonPath,
    csvPath,
  }, null, 2));
}

main();
