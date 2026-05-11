import { buildStagedMockPlan, writeStagedPlanReports } from "./lib/stagedMockGeneration";

async function main() {
  const result = await buildStagedMockPlan();
  writeStagedPlanReports(result);
  console.log(JSON.stringify({
    stagedMockCount: result.capacity.stagedMockCount,
    stagedListeningFullSets: result.capacity.stagedListeningFullSets,
    stagedReading3SectionModules: result.capacity.stagedReading3SectionModules,
    validWritingFullSets: result.capacity.validWritingFullSets,
    validSpeakingFullSets: result.capacity.validSpeakingFullSets,
    report: "reports/mock-generation/staged-plan.json",
  }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

