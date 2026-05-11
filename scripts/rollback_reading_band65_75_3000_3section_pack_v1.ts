// @ts-nocheck
import fs from "node:fs";
import path from "node:path";

const PACK_CODE = "ielts_academic_reading_band65_75_3000_3section_pack_v1";
const PACK_SLUG = "ielts-academic-reading-band65-75-3000-3section-pack-v1";
const ROOT = process.cwd();
const IMPORT_ROOT = path.join(ROOT, "data", "imports", PACK_SLUG);
const REPORT_PATH = path.join(ROOT, "docs", "rollback_reading_band65_75_3000_3section_pack_v1_report.md");
const IMPORT_EVENTS_PATH = path.join(ROOT, "reports", "monitoring", "content-import-events.jsonl");

function flag(name: string) {
  return process.argv.includes(`--${name}`);
}

function ensureDir(dir: string) {
  fs.mkdirSync(dir, { recursive: true });
}

function safeRemove(target: string, allowedRoot: string) {
  const resolved = path.resolve(target);
  const allowed = path.resolve(allowedRoot);
  if (resolved !== allowed && !resolved.startsWith(`${allowed}${path.sep}`)) {
    throw new Error(`Refusing to remove unsafe path: ${resolved}`);
  }
  if (fs.existsSync(resolved)) fs.rmSync(resolved, { recursive: true, force: true });
}

function appendEvent(eventType: string, status: string, metadata = {}) {
  ensureDir(path.dirname(IMPORT_EVENTS_PATH));
  fs.appendFileSync(IMPORT_EVENTS_PATH, `${JSON.stringify({
    eventType,
    status,
    entityType: "content_import",
    entityId: PACK_CODE,
    metadata,
    createdAt: new Date().toISOString(),
  })}\n`, "utf8");
}

function writeReport(mode: "dry-run" | "commit", removed: boolean) {
  ensureDir(path.dirname(REPORT_PATH));
  fs.writeFileSync(REPORT_PATH, [
    "# Reading Band 6.5-7.5 3-Section Pack Rollback Report",
    "",
    `Generated at: ${new Date().toISOString()}`,
    `Mode: ${mode}`,
    `Source pack: ${PACK_CODE}`,
    `Import root: ${IMPORT_ROOT}`,
    `Import root existed: ${removed ? "yes" : "no"}`,
    mode === "commit" ? "Rollback applied: pack-scoped import directory removed." : "Rollback not applied: dry run only.",
    "",
    "This rollback is scoped only to source_pack ielts_academic_reading_band65_75_3000_3section_pack_v1 and does not touch other content packs.",
    "",
  ].join("\n"), "utf8");
}

try {
  const commit = flag("commit") || flag("apply");
  const existed = fs.existsSync(IMPORT_ROOT);
  appendEvent("content_import_rollback_started", "started", { sourcePack: PACK_CODE, dryRun: !commit, importRoot: IMPORT_ROOT });
  if (commit && existed) safeRemove(IMPORT_ROOT, path.join(ROOT, "data", "imports"));
  writeReport(commit ? "commit" : "dry-run", existed);
  appendEvent("content_import_rollback_completed", "success", { sourcePack: PACK_CODE, dryRun: !commit, removed: commit && existed });
  console.log(`${commit ? "Rollback applied" : "Rollback dry run"} for ${PACK_CODE}. Report: ${REPORT_PATH}`);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  appendEvent("content_import_rollback_failed", "failed", { sourcePack: PACK_CODE, errorMessage: message });
  console.error(message);
  process.exit(1);
}

