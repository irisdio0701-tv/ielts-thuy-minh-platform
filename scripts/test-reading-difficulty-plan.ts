import { buildReadingDifficultyPlan, writeReadingDifficultyReports } from "./lib/stagedMockGeneration";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function main() {
  const plan = await buildReadingDifficultyPlan();
  writeReadingDifficultyReports(plan);
  assert(plan.modules.length > 0, "Reading difficulty planner must produce staged modules.");
  const first = plan.modules[0];
  assert(first.sections.length === 3, "Reading module must have 3 sections.");
  assert(first.totalQuestions === 40, "Reading module must total 40 questions.");
  assert(first.sections[0].difficultyScore <= first.sections[1].difficultyScore, "Section 1 difficulty must be <= Section 2.");
  assert(first.sections[1].difficultyScore <= first.sections[2].difficultyScore, "Section 2 difficulty must be <= Section 3.");
  if (first.structure === "staged_3_section_composite") {
    assert(first.needsReadingHumanReview, "Composite Reading section must require human review.");
    assert(first.sections[2].composite, "Section 3 must be marked composite.");
  }
  assert(first.sections.every((section) => section.questionIds.length === section.questionCount), "Question IDs must be preserved.");
  console.log("Reading difficulty planner test passed.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

