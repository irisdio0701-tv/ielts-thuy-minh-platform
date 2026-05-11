import { readFileSync } from "node:fs";
import { join } from "node:path";
import { AuditCheck, reportPaths, writeJsonReport, writeMarkdownReport } from "./lib/productionAuditUtils";

function read(relativePath: string) {
  try {
    return readFileSync(join(process.cwd(), relativePath), "utf8");
  } catch {
    return "";
  }
}

function checkFilePattern(name: string, file: string, patterns: string[], message: string): AuditCheck {
  const content = read(file);
  const missing = patterns.filter((pattern) => !content.includes(pattern));
  return {
    name,
    status: missing.length ? "warning" : "pass",
    message: missing.length ? `${message} Missing: ${missing.join(", ")}` : message,
    productionBlocker: false,
    evidence: { file, patterns, missing },
  };
}

function main() {
  const checks: AuditCheck[] = [
    checkFilePattern(
      "Writing submit persists before teacher review",
      "src/app/api/student/writing/submit/route.ts",
      ["prodWritingSubmission.create", "teacherReviewStatus: \"pending\"", "WRITING_ANSWER_REQUIRED", "WRITING_RESPONSE_TOO_SHORT"],
      "Writing submit blocks empty/very short answers, persists a submission, and leaves teacher review pending.",
    ),
    checkFilePattern(
      "Writing word-count and minimum warning",
      "src/app/api/student/writing/submit/route.ts",
      ["countWords", "minimumWordCount", "validationWarnings"],
      "Writing API computes word count and returns minimum-word guidance without fabricating examiner feedback.",
    ),
    checkFilePattern(
      "Writing teacher review rubric",
      "src/modules/review/teacherReviewDb.ts",
      ["taskResponseOrAchievementScore", "coherenceCohesionScore", "lexicalResourceScore", "grammarScore", "teacher_reviewed"],
      "Teacher review stores IELTS-style Writing rubric scores and marks reviewed submissions.",
    ),
    checkFilePattern(
      "Learner reviewed feedback visibility",
      "src/modules/review/teacherReviewDb.ts",
      ["getVisibleTeacherFeedback", "visibleToStudent: true", "take: 20"],
      "Learner-visible reviewed feedback is bounded and explicit.",
    ),
    checkFilePattern(
      "Writing/Speaking review regression test",
      "scripts/test-writing-speaking-review.ts",
      ["Writing feedback should be visible", "Speaking feedback should be visible", "teacher_reviewed"],
      "Integration regression covers teacher feedback persistence and learner-visible feedback records.",
    ),
  ];
  const paths = reportPaths("writing-production", "summary.md", "writing-audit.json");
  writeMarkdownReport(paths.markdown, "Writing production audit", checks);
  writeJsonReport(paths.json, {
    generatedAt: new Date().toISOString(),
    productionReadyForTeacherFallback: checks.every((check) => check.status === "pass"),
    checks,
  });
  console.log(`Writing production audit written to ${paths.markdown}`);
}

main();
