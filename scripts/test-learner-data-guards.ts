import fs from "node:fs";
import path from "node:path";
import { GET as getRwsLearner } from "../src/app/api/ielts/practice/rws-pack-v1/route";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function collectKeys(value: unknown, keys = new Set<string>()) {
  if (!value || typeof value !== "object") return keys;
  if (Array.isArray(value)) {
    value.forEach((item) => collectKeys(item, keys));
    return keys;
  }
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    keys.add(key);
    collectKeys(child, keys);
  }
  return keys;
}

const forbiddenLearnerKeys = [
  "answer",
  "answerKey",
  "answer_key",
  "answer_key_json",
  "modelAnswer",
  "model_answer",
  "answerGuide",
  "answer_guide",
  "verification",
  "verificationEvidence",
  "verification_evidence_json",
  "transcript",
  "explanation",
  "rubric",
];

async function main() {
const listResponse = await getRwsLearner(new Request("http://local.test/api/ielts/practice/rws-pack-v1?skill=reading&page=1&pageSize=500"));
const listPayload = await listResponse.json();
assert(listResponse.status === 200, "RWS learner list should be available.");
assert(listPayload.pagination.pageSize === 50, "Learner RWS pageSize must be capped at 50.");
assert(Array.isArray(listPayload.questions), "Learner RWS response must include question list.");
assert(listPayload.questions.length <= 50, "Learner RWS response must return at most 50 questions.");
const learnerKeys = collectKeys(listPayload.questions);
for (const key of forbiddenLearnerKeys) {
  assert(!learnerKeys.has(key), `Learner RWS pre-submit list leaked forbidden key: ${key}`);
}

const firstId = listPayload.questions[0]?.id;
if (firstId) {
  const detailResponse = await getRwsLearner(new Request(`http://local.test/api/ielts/practice/rws-pack-v1?id=${encodeURIComponent(firstId)}`));
  const detailPayload = await detailResponse.json();
  assert(detailResponse.status === 200, "RWS learner detail should be available for a listed item.");
  const detailKeys = collectKeys(detailPayload.question);
  for (const key of forbiddenLearnerKeys) {
    assert(!detailKeys.has(key), `Learner RWS pre-submit detail leaked forbidden key: ${key}`);
  }
}

const root = process.cwd();
const questionBankPage = fs.readFileSync(path.join(root, "src", "app", "question-bank", "page.tsx"), "utf8");
assert(!questionBankPage.includes("{item.answer}"), "Question bank cards must not render item.answer before submission.");
assert(!questionBankPage.includes("answerKey.verification_status"), "Question bank cards must not render answer-key verification before submission.");

const practicePage = fs.readFileSync(path.join(root, "src", "app", "question-bank", "practice", "[id]", "page.tsx"), "utf8");
assert(!practicePage.includes("answerKey.verification_status"), "Practice page sidebar must not render answer-key verification before submission.");
assert(!practicePage.includes("audit.score"), "Practice page sidebar must not render internal audit score before submission.");

const scoreObjectiveRoute = fs.readFileSync(path.join(root, "src", "app", "api", "practice", "score-objective", "route.ts"), "utf8");
assert(scoreObjectiveRoute.includes("requireAnyRole"), "Objective scoring API must require authenticated role before returning answers.");

const adminRwsRoute = fs.readFileSync(path.join(root, "src", "app", "api", "admin", "rws-pack-v1", "route.ts"), "utf8");
assert(adminRwsRoute.includes("requireAnyRole([\"admin\", \"super_admin\"])"), "Admin RWS API must require admin/super_admin.");

console.log(JSON.stringify({
  status: "passed",
  checks: [
    "RWS learner list caps page size",
    "RWS learner list omits answer/model/verification/transcript keys",
    "RWS learner detail omits answer/model/verification/transcript keys",
    "Question bank cards do not render answers before submit",
    "Practice sidebar does not render answer-key verification or audit score before submit",
    "Objective scoring API has auth guard",
    "Admin RWS API has admin guard",
  ],
}, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
