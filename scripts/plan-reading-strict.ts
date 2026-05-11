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
    module.sections.length === 3 &&
    module.totalQuestions === 40 &&
    !module.needsReadingHumanReview &&
    module.qaBlockers.length === 0
  );
  const blockedStrictCandidates = plan.modules.filter((module) => module.structure === "strict_3_passage" && !strictReady.includes(module));
  const result = {
    generatedAt: new Date().toISOString(),
    strictReadyCount: strictReady.length,
    blockedStrictCandidateCount: blockedStrictCandidates.length,
    strictReady,
    blockedStrictCandidates: blockedStrictCandidates.map((module) => ({
      readingModuleCode: module.readingModuleCode,
      qaBlockers: module.qaBlockers,
      needsReadingHumanReview: module.needsReadingHumanReview,
    })),
  };
  writeJsonReport(join(reportDir, "reading-strict-plan.json"), result);
  writeCsv("reading-strict-plan.csv", [
    ["readingModuleCode", "section1Ids", "section1QuestionCount", "section1Difficulty", "section2Ids", "section2QuestionCount", "section2Difficulty", "section3Ids", "section3QuestionCount", "section3Difficulty", "totalQuestions"],
    ...strictReady.map((module) => [
      module.readingModuleCode,
      module.sections[0]?.contentIds.join("|"),
      module.sections[0]?.questionCount,
      module.sections[0]?.difficultyScore,
      module.sections[1]?.contentIds.join("|"),
      module.sections[1]?.questionCount,
      module.sections[1]?.difficultyScore,
      module.sections[2]?.contentIds.join("|"),
      module.sections[2]?.questionCount,
      module.sections[2]?.difficultyScore,
      module.totalQuestions,
    ]),
  ]);
  writeFileSync(join(reportDir, "reading-strict-plan.md"), [
    "# Strict Reading plan",
    "",
    `Generated: ${result.generatedAt}`,
    "",
    `- Strict ready modules: ${result.strictReadyCount}`,
    `- Blocked strict candidates: ${result.blockedStrictCandidateCount}`,
    "",
    strictReady.length ? "Strict-ready modules are listed in reading-strict-plan.csv." : "No strict 3-passage / 40-question Reading module is currently production-ready. Use reading:plan:repair to review composite modules.",
    "",
  ].join("\n"), "utf8");
  console.log(JSON.stringify({ strictReadyCount: result.strictReadyCount, report: "reports/mock-generation/reading-strict-plan.md" }, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack || error.message : String(error));
  process.exit(1);
});
