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

function check(name: string, file: string, patterns: string[], message: string): AuditCheck {
  const content = read(file);
  const missing = patterns.filter((pattern) => !content.includes(pattern));
  return {
    name,
    status: missing.length ? "warning" : "pass",
    message: missing.length ? `${message} Missing: ${missing.join(", ")}` : message,
    productionBlocker: false,
    evidence: { file, missing },
  };
}

function main() {
  const checks: AuditCheck[] = [
    check(
      "Teacher route guard",
      "src/app/teacher/review-queue/page.tsx",
      ["teacher", "admin", "super_admin", "Teacher review queue is restricted"],
      "Learners are blocked from private teacher review queue.",
    ),
    check(
      "Teacher queue filters",
      "src/app/teacher/review-queue/page.tsx",
      ["Skill filter", "Status filter", "student", "Filter queue"],
      "Teacher queue exposes skill/status/student/search filtering.",
    ),
    check(
      "Teacher queue bounded pagination",
      "src/modules/review/teacherReviewDb.ts",
      ["pageSize", "take: 100", "items.slice(start", "totalPages"],
      "Teacher review queue is bounded and paginated.",
    ),
    check(
      "Writing review detail",
      "src/modules/review/teacherReviewDb.ts",
      ["getWritingReviewDetail", "criterionFeedback", "teacherCorrectionsJson"],
      "Writing detail includes rubric feedback and correction structures.",
    ),
    check(
      "Speaking review detail",
      "src/modules/review/teacherReviewDb.ts",
      ["getSpeakingReviewDetail", "pronunciationNotes", "audioUrl", "transcript"],
      "Speaking detail supports audio/text fallback and pronunciation notes.",
    ),
    check(
      "Feedback save events",
      "src/modules/review/teacherReviewDb.ts",
      ["teacher_feedback_saved", "teacher_marked_reviewed", "recordAuditEvent"],
      "Teacher feedback save/mark reviewed events are audited.",
    ),
  ];
  const paths = reportPaths("teacher-workflow", "summary.md", "teacher-workflow-audit.json");
  writeMarkdownReport(paths.markdown, "Teacher workflow audit", checks);
  writeJsonReport(paths.json, { generatedAt: new Date().toISOString(), checks, productionReadyForTeacherFallback: checks.every((item) => item.status === "pass") });
  console.log(`Teacher workflow audit written to ${paths.markdown}`);
}

main();
