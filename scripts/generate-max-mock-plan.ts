import { assertNoPlanReuse, buildMockInventoryAndPlan, writeInventoryReports, writePlanReports } from "./lib/mockGeneration";

async function main() {
  const { inventory, plan } = await buildMockInventoryAndPlan();
  assertNoPlanReuse(plan);
  writeInventoryReports(inventory);
  writePlanReports(plan, inventory);
  console.log(JSON.stringify({
    plannedMocks: plan.length,
    readyMocks: plan.filter((entry) => entry.status === "ready").length,
    draftMocks: plan.filter((entry) => entry.status !== "ready").length,
    report: "reports/mock-generation/plan.md",
  }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

