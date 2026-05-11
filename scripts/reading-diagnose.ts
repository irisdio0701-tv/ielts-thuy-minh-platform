import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildReadingDifficultyPlan, writeReadingDifficultyReports } from "./lib/stagedMockGeneration";
import { ensureDir, writeJsonReport } from "./lib/productionAuditUtils";

const reportDir = join(process.cwd(), "reports", "mock-generation");

function csvCell(value: unknown) {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

function writeCsv(fileName: string, rows: unknown[][]) {
  ensureDir(reportDir);
  writeFileSync(join(reportDir, fileName), `${rows.map((row) => row.map(csvCell).join(",")).join("\n")}\n`, "utf8");
}

async function main() {
  const plan = await buildReadingDifficultyPlan();
  writeReadingDifficultyReports(plan);

  const strictReady = plan.modules.filter((module) =>
    module.structure === "strict_3_passage" &&
    module.totalQuestions === 40 &&
    module.sections.length === 3 &&
    !module.needsReadingHumanReview &&
    module.qaBlockers.length === 0
  );
  const composite = plan.modules.filter((module) => module.structure === "staged_3_section_composite");
  const blocked = plan.modules.filter((module) => module.qaBlockers.length > 0 || module.needsReadingHumanReview);

  const summary = {
    generatedAt: new Date().toISOString(),
    totalModules: plan.modules.length,
    strictReadyCount: strictReady.length,
    strict3PassageCount: plan.modules.filter((module) => module.structure === "strict_3_passage").length,
    stagedCompositeCount: composite.length,
    humanReviewRequiredCount: plan.modules.filter((module) => module.needsReadingHumanReview).length,
    blockedCount: blocked.length,
    difficultyMethod: "band/level metadata, passage length, question-type weighting, and original section order",
    productionRule: "Only strict_3_passage modules with 3 sections, 40 questions, no QA blockers, and no human review requirement are strict learner-ready candidates.",
  };

  writeJsonReport(join(reportDir, "reading-diagnose.json"), { ...summary, sample: plan.modules.slice(0, 10) });
  writeCsv("reading-strict-ready.csv", [
    ["readingModuleCode", "section1Ids", "section1Difficulty", "section2Ids", "section2Difficulty", "section3Ids", "section3Difficulty", "totalQuestions"],
    ...strictReady.map((module) => [
      module.readingModuleCode,
      module.sections[0]?.contentIds.join("|"),
      module.sections[0]?.difficultyScore,
      module.sections[1]?.contentIds.join("|"),
      module.sections[1]?.difficultyScore,
      module.sections[2]?.contentIds.join("|"),
      module.sections[2]?.difficultyScore,
      module.totalQuestions,
    ]),
  ]);
  writeCsv("reading-human-review-queue.csv", [
    ["readingModuleCode", "structure", "section1Ids", "section2Ids", "section3Ids", "section3Composite", "totalQuestions", "qaBlockers", "reviewReason"],
    ...blocked.map((module) => [
      module.readingModuleCode,
      module.structure,
      module.sections[0]?.contentIds.join("|"),
      module.sections[1]?.contentIds.join("|"),
      module.sections[2]?.contentIds.join("|"),
      module.sections[2]?.composite ? "yes" : "no",
      module.totalQuestions,
      module.qaBlockers.join("|"),
      module.needsReadingHumanReview ? "composite_or_non_strict_structure_needs_human_review" : "qa_blocker",
    ]),
  ]);
  writeCsv("reading-blocked.csv", [
    ["readingModuleCode", "blockerType", "detail"],
    ...blocked.flatMap((module) => {
      const rows: unknown[][] = [];
      if (module.needsReadingHumanReview) rows.push([module.readingModuleCode, "needs_human_review", "Reading section structure is composite or not strict 3-passage."]);
      for (const blocker of module.qaBlockers) rows.push([module.readingModuleCode, "qa_blocker", blocker]);
      return rows;
    }),
  ]);

  writeFileSync(join(reportDir, "reading-strict-cleanup.md"), [
    "# Reading strict cleanup",
    "",
    `Generated: ${summary.generatedAt}`,
    "",
    `- Total 3-section/40-question modules planned: ${summary.totalModules}`,
    `- Strict 3-passage ready modules: ${summary.strictReadyCount}`,
    `- Strict 3-passage candidates: ${summary.strict3PassageCount}`,
    `- Staged composite modules: ${summary.stagedCompositeCount}`,
    `- Human review required: ${summary.humanReviewRequiredCount}`,
    `- Blocked modules: ${summary.blockedCount}`,
    "",
    "## Difficulty ordering",
    "",
    "Sections are ordered by estimated difficulty: Section 1 easiest, Section 2 medium/hard, Section 3 hardest. The score uses band/level metadata where available, passage length, question-type weighting, and original section order.",
    "",
    "## Production gate",
    "",
    "Composite Reading modules are useful for staging only. They are not strict Academic Reading modules until a human reviewer approves the structure or repairs them into three independent passages totaling 40 questions.",
    "",
  ].join("\n"), "utf8");

  console.log(JSON.stringify(summary, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack || error.message : String(error));
  process.exit(1);
});
