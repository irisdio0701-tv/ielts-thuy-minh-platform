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
  const repairQueue = plan.modules.filter((module) => module.needsReadingHumanReview || module.structure === "staged_3_section_composite" || module.qaBlockers.length > 0);
  const result = {
    generatedAt: new Date().toISOString(),
    repairQueueCount: repairQueue.length,
    compositeCount: repairQueue.filter((module) => module.structure === "staged_3_section_composite").length,
    qaBlockedCount: repairQueue.filter((module) => module.qaBlockers.length > 0).length,
    policy: {
      composite: "Human reviewer must approve the two-source Section 3 or replace it with one independent hard passage while preserving 40 total questions.",
      qaBlocked: "Resolve QA blockers before strict learner-ready publish.",
    },
  };
  writeJsonReport(join(reportDir, "reading-repair-plan.json"), { ...result, modules: repairQueue });
  writeCsv("reading-repair-plan.csv", [
    ["readingModuleCode", "structure", "section1Ids", "section1Count", "section2Ids", "section2Count", "section3Ids", "section3Count", "section3Composite", "qaBlockers", "recommendedAction"],
    ...repairQueue.map((module) => [
      module.readingModuleCode,
      module.structure,
      module.sections[0]?.contentIds.join("|"),
      module.sections[0]?.questionCount,
      module.sections[1]?.contentIds.join("|"),
      module.sections[1]?.questionCount,
      module.sections[2]?.contentIds.join("|"),
      module.sections[2]?.questionCount,
      module.sections[2]?.composite ? "yes" : "no",
      module.qaBlockers.join("|"),
      module.structure === "staged_3_section_composite"
        ? "Review composite Section 3; approve only if pedagogically valid or repair to one hard passage."
        : "Resolve QA blocker before publish.",
    ]),
  ]);
  writeFileSync(join(reportDir, "reading-repair-plan.md"), [
    "# Reading repair plan",
    "",
    `Generated: ${result.generatedAt}`,
    "",
    `- Repair queue: ${result.repairQueueCount}`,
    `- Composite modules needing human review: ${result.compositeCount}`,
    `- QA-blocked modules: ${result.qaBlockedCount}`,
    "",
    "## Recommended repair path",
    "",
    "1. Keep question-answer relationships intact.",
    "2. Review composite Section 3 modules first because they already total 40 questions but are not strict three-passage modules.",
    "3. Approve a composite only for beta/staging; for production strict Academic Reading, replace with one independent hard passage or mark the module as non-strict practice.",
    "4. Do not expose answer keys or evidence before submit.",
    "",
  ].join("\n"), "utf8");
  console.log(JSON.stringify({ repairQueueCount: result.repairQueueCount, compositeCount: result.compositeCount, report: "reports/mock-generation/reading-repair-plan.md" }, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack || error.message : String(error));
  process.exit(1);
});
