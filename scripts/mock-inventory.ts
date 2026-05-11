import { buildMockInventoryAndPlan, writeInventoryReports } from "./lib/mockGeneration";

async function main() {
  const { inventory } = await buildMockInventoryAndPlan();
  writeInventoryReports(inventory);
  console.log(JSON.stringify({
    publishableMockCount: inventory.mockTestCapacity.publishableMockCount,
    draftMockCount: inventory.mockTestCapacity.draftMockCount,
    bottleneckSkill: inventory.mockTestCapacity.bottleneckSkill,
    report: "reports/mock-generation/inventory.md",
  }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

