import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function readJson(path: string) {
  return JSON.parse(readFileSync(join(process.cwd(), path), "utf8"));
}

function main() {
  const upliftPath = "reports/ielts-content-qa/content-qa-uplift.json";
  const blocklistPath = "reports/ielts-content-qa/learner-ready-blocklist.json";
  assert(existsSync(join(process.cwd(), upliftPath)), "Missing content QA uplift report. Run npm run content-qa:uplift.");
  assert(existsSync(join(process.cwd(), blocklistPath)), "Missing learner-ready blocklist. Run npm run content-qa:uplift.");
  const uplift = readJson(upliftPath);
  const blocklist = readJson(blocklistPath);
  assert(uplift.after.criticalLearnerReady === 0, "Critical learner-ready count must be zero after uplift gates.");
  assert(uplift.after.answerMismatchLearnerReady === 0, "Answer mismatch learner-ready count must be zero after uplift gates.");
  assert(uplift.after.missingAnswerKeyLearnerReady === 0, "Missing answer key learner-ready count must be zero after uplift gates.");
  assert(uplift.after.officialClaimRiskLearnerReady === 0, "Official-claim-risk learner-ready count must be zero after uplift gates.");
  assert(uplift.gates.criticalBlocksPublish === true, "Critical QA gate must block publish.");
  assert(uplift.gates.needsHumanReviewBlocksLearnerReady === true, "Human-review gate must block learner-ready state.");
  assert(Object.keys(blocklist.blocklist || {}).length === uplift.after.learnerReadyBlockedByGate, "Blocklist size must match uplift blocked count.");
  console.log("Content QA uplift report checks passed.");
}

main();
