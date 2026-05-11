import { readFileSync } from "node:fs";
import { join } from "node:path";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function read(path: string) {
  return readFileSync(join(process.cwd(), path), "utf8");
}

function main() {
  const hubPage = read("src/app/mock-test/page.tsx");
  const sessionPage = read("src/app/mock-test/session/[sessionId]/page.tsx");
  const reportPage = read("src/app/mock-test/session/[sessionId]/report/page.tsx");
  const runner = read("src/components/mock-test/MockTestSessionRunner.tsx");
  const sessionService = read("src/modules/mock-test/mockTestSessionDb.ts");

  assert(hubPage.includes("IELTS-style academic practice material. Not an official IELTS test."), "Mock hub should show the required disclaimer.");
  assert(hubPage.includes("/mock-test/session/${session.id}"), "Recent sessions should link back into the persisted exam room.");
  assert(hubPage.includes("/mock-test/session/${session.id}/report"), "Review-ready sessions should link to the report.");

  assert(sessionPage.includes("Listening → Reading → Writing → Speaking → Review"), "Session page should show controlled module order.");
  assert(sessionPage.includes("Final review"), "Session page should show final review lock/unlock status.");
  assert(sessionPage.includes("IELTS-style academic practice material. Not an official IELTS test."), "Session page should show the required disclaimer.");

  assert(runner.includes("window.confirm"), "Module submit should require learner confirmation.");
  assert(runner.includes("This module is locked until earlier modules are submitted."), "Future modules should be visibly locked.");
  assert(runner.includes("activeSection.submitted && question.transcript"), "Listening transcript should only render after module submission.");
  assert(runner.includes("activeSection.submitted ?"), "Answer review should only render after module submission.");

  assert(reportPage.includes("Final review is locked until Listening, Reading, Writing, and Speaking have all been submitted."), "Final report should stay locked before completion.");
  assert(reportPage.includes("Writing and Speaking scores are never fabricated."), "Report should clearly avoid fake Writing/Speaking scores.");
  assert(reportPage.includes("Module lifecycle and scoring"), "Report should show module-level lifecycle evidence.");

  for (const eventName of ["mock_started", "invalid_mock_start_blocked", "draft_saved", "module_submitted", "final_review_unlocked"]) {
    assert(sessionService.includes(eventName), `Mock session service should log ${eventName}.`);
  }

  console.log("Mock exam-room UI smoke checks passed.");
}

main();
