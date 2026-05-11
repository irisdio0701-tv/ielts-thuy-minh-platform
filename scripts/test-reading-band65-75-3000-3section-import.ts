import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const PACK_CODE = "ielts_academic_reading_band65_75_3000_3section_pack_v1";
const PACK_SLUG = "ielts-academic-reading-band65-75-3000-3section-pack-v1";
const IMPORT_ROOT = path.join(ROOT, "data", "imports", PACK_SLUG);
const REPORT_PATH = path.join(ROOT, "docs", "publish_reading_band65_75_3000_3section_pack_v1_report.md");

function fail(message: string): never {
  throw new Error(message);
}

function readJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
}

function assert(condition: unknown, message: string) {
  if (!condition) fail(message);
}

assert(fs.existsSync(IMPORT_ROOT), `Import root missing: ${IMPORT_ROOT}`);
assert(fs.existsSync(REPORT_PATH), `Import report missing: ${REPORT_PATH}`);

const rootManifest = readJson<{
  sourcePack?: string;
  totalQuestions?: number;
  shardManifest?: string;
}>(path.join(IMPORT_ROOT, "imported-question-bank.json"));

assert(rootManifest.sourcePack === PACK_CODE, "imported-question-bank sourcePack mismatch");
assert(rootManifest.totalQuestions === 120000, `Expected 120000 questions, found ${rootManifest.totalQuestions}`);
assert(rootManifest.shardManifest === "question-shards-manifest.json", "Missing shard manifest reference");

const shardManifest = readJson<{
  totalQuestions?: number;
  shardCount?: number;
  totals?: { bySkill?: Record<string, number> };
  shards?: Array<{ file: string; count: number }>;
}>(path.join(IMPORT_ROOT, "question-shards-manifest.json"));

assert(shardManifest.totalQuestions === 120000, `Shard total mismatch: ${shardManifest.totalQuestions}`);
assert(shardManifest.totals?.bySkill?.reading === 120000, `Reading total mismatch: ${shardManifest.totals?.bySkill?.reading}`);
assert((shardManifest.shardCount ?? 0) > 0, "Expected at least one question shard");
assert((shardManifest.shards ?? []).every((shard) => fs.existsSync(path.join(IMPORT_ROOT, shard.file))), "One or more question shards are missing");

const passageIndex = readJson<Record<string, string>>(path.join(IMPORT_ROOT, "reading-passages-index.json"));
assert(Object.keys(passageIndex).length === 9000, `Expected 9000 passage refs, found ${Object.keys(passageIndex).length}`);
assert(Object.values(passageIndex).every((file) => fs.existsSync(path.join(IMPORT_ROOT, file))), "One or more passage shards are missing");

const firstShardPath = path.join(IMPORT_ROOT, shardManifest.shards?.[0]?.file ?? "");
const firstShard = readJson<{ questions?: Array<Record<string, unknown>> }>(firstShardPath);
const maybeFirstQuestion = firstShard.questions?.[0];
assert(maybeFirstQuestion, "First shard has no questions");
const firstQuestion = maybeFirstQuestion as Record<string, unknown>;
assert(firstQuestion.skill === "reading", "First question is not Reading");
assert(firstQuestion.status === "published", `First question status is ${String(firstQuestion.status)}, expected published`);
assert(firstQuestion.passageRef && !("passage" in firstQuestion), "Question shard should reference passageRef without embedding full passage text");
assert(!/official\s+ielts/iu.test([
  firstQuestion.question,
  firstQuestion.blueprint,
  firstQuestion.explanation,
  firstQuestion.sourcePack,
].filter(Boolean).join(" ").replace(/Not an official IELTS test/giu, "")), "Learner-facing imported question fields contain unsafe official IELTS wording");

const report = fs.readFileSync(REPORT_PATH, "utf8");
assert(/Status:\s+PASS/u.test(report), "Import report does not show PASS validation");
assert(/Written questions:\s+120000/u.test(report), "Import report does not show 120000 written questions");

console.log("Reading Band 6.5-7.5 3-section import smoke test passed.");

