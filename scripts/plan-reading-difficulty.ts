import { buildReadingDifficultyPlan, writeReadingDifficultyReports } from "./lib/stagedMockGeneration";

async function main() {
  const plan = await buildReadingDifficultyPlan();
  writeReadingDifficultyReports(plan);
  console.log(JSON.stringify({
    modules: plan.modules.length,
    strict3Passage: plan.modules.filter((module) => module.structure === "strict_3_passage").length,
    stagedComposite: plan.modules.filter((module) => module.structure === "staged_3_section_composite").length,
    report: "reports/mock-generation/reading-difficulty-plan.md",
  }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

