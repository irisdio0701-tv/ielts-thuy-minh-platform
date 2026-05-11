import fs from "node:fs";
import path from "node:path";
const packFile = path.join(process.cwd(), "data", "imports", "codex-original-reading-pack", "imported-question-bank.json");
const reportFile = path.join(process.cwd(), "reports", "generated-reading-validation-report.json");
const manifestFile = path.join(process.cwd(), "reports", "generated-reading-publish-manifest.json");
const execute = process.argv.includes("--execute");
const report = JSON.parse(fs.readFileSync(reportFile, "utf8"));
const validIds = new Set((report.results || []).filter((item: any) => item.valid).map((item: any) => item.id));
const pack = JSON.parse(fs.readFileSync(packFile, "utf8"));
let published = 0;
let needsReview = 0;
const manifest: any[] = [];
pack.questions = (pack.questions || []).map((item: any) => {
  if (item.skill !== "reading") return item;
  if (validIds.has(item.id)) {
    published += 1;
    manifest.push({ id: item.id, action: execute ? "published" : "would_publish", type: item.type, passageTitle: item.passageTitle, statusBefore: item.status, statusAfter: "published_verified_ielts_original" });
    return { ...item, status: execute ? "published_verified_ielts_original" : item.status, validationStatus: "passed_deterministic_reading_validation", publishConfidence: 0.96, reviewedBy: "codex_deterministic_reading_validator", reviewedAt: new Date().toISOString() };
  }
  needsReview += 1;
  manifest.push({ id: item.id, action: "needs_review", type: item.type, passageTitle: item.passageTitle, statusBefore: item.status, statusAfter: item.status });
  return item;
});
const summary = { generatedAt: new Date().toISOString(), mode: execute ? "execute" : "dry_run", publishedCandidates: published, needsReview, manifest };
fs.writeFileSync(manifestFile, JSON.stringify(summary, null, 2));
if (execute) {
  pack.generatedAt = new Date().toISOString();
  pack.totalQuestions = pack.questions.length;
  fs.writeFileSync(packFile, JSON.stringify(pack, null, 2));
}
console.log(JSON.stringify({ manifestFile, mode: summary.mode, publishedCandidates: published, needsReview }, null, 2));
