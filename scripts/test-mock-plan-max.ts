import fs from "fs";
import path from "path";
import { assertNoPlanReuse, buildMockInventoryAndPlan, writePlanReports } from "./lib/mockGeneration";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function main() {
  const { inventory, plan } = await buildMockInventoryAndPlan();
  assertNoPlanReuse(plan);
  writePlanReports(plan, inventory);
  assert(plan.length === inventory.mockTestCapacity.draftMockCount, "Plan length must equal structural draft capacity.");
  assert(
    plan.filter((entry) => entry.status === "ready").length === inventory.mockTestCapacity.publishableMockCount,
    "Ready plan count must equal strict publishable capacity.",
  );
  for (const entry of plan) {
    assert(entry.questionCounts.listening === 40, `${entry.mockTestCode} must have 40 Listening questions.`);
    assert(entry.questionCounts.reading === 40, `${entry.mockTestCode} must have 40 Reading questions.`);
    assert(entry.questionCounts.writing === 2, `${entry.mockTestCode} must have 2 Writing tasks.`);
    assert(entry.listeningSectionIds.length === 4, `${entry.mockTestCode} must keep 4 Listening sections.`);
    assert(entry.readingPassageIds.length === 3, `${entry.mockTestCode} must keep 3 Reading passages.`);
  }
  assert(fs.existsSync(path.join(process.cwd(), "reports", "mock-generation", "plan.json")), "Plan JSON report must be written.");
  console.log("Maximum mock plan test passed.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

