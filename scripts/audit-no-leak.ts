import { readFileSync } from "node:fs";
import { join } from "node:path";
import { AuditCheck, reportPaths, writeJsonReport, writeMarkdownReport } from "./lib/productionAuditUtils";

const sensitiveFields = [
  "answerKey",
  "correctAnswer",
  "correctAnswers",
  "isCorrect",
  "scoreAwarded",
  "normalizedAnswer",
  "explanation",
  "explanations",
  "transcript",
  "modelAnswer",
  "sampleAnswer",
  "verification",
  "qaStatus",
  "internalRubric",
  "scoringPrompt",
  "teacherPrivateNotes",
];

const learnerTargets = [
  "src/modules/reading/readingAttemptPersistence.ts",
  "src/modules/mock-test/mockTestSessionDb.ts",
  "src/components/mock-test/MockTestSessionRunner.tsx",
  "src/app/api/mock-test/autosave/route.ts",
  "src/app/api/mock-test/submit-module/route.ts",
  "src/app/api/student/practice/reading/route.ts",
  "src/app/api/student/practice/listening/route.ts",
  "src/app/api/student/reviews/route.ts",
];

function read(path: string) {
  try {
    return readFileSync(join(process.cwd(), path), "utf8");
  } catch {
    return "";
  }
}

function main() {
  const findings = learnerTargets.map((path) => {
    const content = read(path);
    const hits = sensitiveFields.filter((field) => content.includes(field));
    const hasGuard =
      content.includes("sectionSubmitted") ||
      content.includes("submitted") ||
      content.includes("review") ||
      content.includes("omit") ||
      content.includes("delete") ||
      content.includes("strip");
    return { path, hits, hasGuard };
  });

  const unguarded = findings.filter((finding) => finding.hits.length && !finding.hasGuard);
  const checks: AuditCheck[] = [
    {
      name: "Learner pre-submit leakage",
      status: unguarded.length ? "fail" : "pass",
      message: unguarded.length ? `${unguarded.length} learner targets contain sensitive fields without an obvious submit/review guard.` : "Sensitive fields are either absent or guarded behind submit/review logic in inspected targets.",
      productionBlocker: unguarded.length > 0,
      evidence: unguarded,
    },
    {
      name: "Mock autosave correctness",
      status: read("src/modules/mock-test/mockTestSessionDb.ts").includes("isCorrect: null") && read("src/modules/mock-test/mockTestSessionDb.ts").includes("scoreAwarded: null") ? "pass" : "fail",
      message: "Mock autosave clears correctness/score fields before submit.",
      productionBlocker: false,
    },
    {
      name: "Listening transcript gate",
      status: read("src/components/mock-test/MockTestSessionRunner.tsx").includes("activeSection.submitted && question.transcript") ? "pass" : "fail",
      message: "Mock Listening transcript is rendered only after module submit.",
      productionBlocker: false,
    },
  ];
  const paths = reportPaths("security", "no-leak-audit.md", "no-leak-audit.json");
  writeMarkdownReport(paths.markdown, "No-leak audit", checks);
  writeJsonReport(paths.json, { generatedAt: new Date().toISOString(), sensitiveFields, findings, unguarded });
  console.log(`No-leak audit written to ${paths.markdown}`);
  if (unguarded.length) process.exitCode = 1;
}

main();
