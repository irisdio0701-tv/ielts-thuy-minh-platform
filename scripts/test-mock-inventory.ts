import fs from "fs";
import path from "path";
import { buildMockInventoryAndPlan, writeInventoryReports } from "./lib/mockGeneration";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function main() {
  const { inventory } = await buildMockInventoryAndPlan();
  writeInventoryReports(inventory);
  assert(inventory.totals.reading > 0, "Reading inventory must come from real content.");
  assert(inventory.totals.writing > 0, "Writing inventory must come from real content.");
  assert(inventory.totals.speaking > 0, "Speaking inventory must come from real content.");
  assert(inventory.totals.listening > 0, "Listening inventory must come from real content.");
  assert(
    inventory.mockTestCapacity.publishableMockCount <= inventory.mockTestCapacity.draftMockCount,
    "Publishable capacity cannot exceed draft structural capacity.",
  );
  assert(fs.existsSync(path.join(process.cwd(), "reports", "mock-generation", "inventory.md")), "Inventory markdown report must be written.");
  assert(fs.existsSync(path.join(process.cwd(), "reports", "mock-generation", "inventory.json")), "Inventory JSON report must be written.");
  console.log("Mock inventory test passed.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

