import { validateMockTestShapeForPublish } from "../src/modules/mock-test/mockTestPublishValidator";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const incomplete = validateMockTestShapeForPublish({ id: "mock-incomplete", title: "Incomplete", status: "published", sections: [
  { skill: "reading", questionCount: 40, answerKeysReady: true },
] });
assert(!incomplete.canPublish, "Incomplete mock test must not publish.");
assert(incomplete.missing.some((item) => item.includes("Listening")), "Missing Listening requirement should be reported.");
assert(incomplete.warnings.length > 0, "Published incomplete mock test should carry a warning.");

const complete = validateMockTestShapeForPublish({ id: "mock-complete", title: "Complete", sections: [
  { skill: "listening", questionCount: 40, audioApproved: true, audioUrl: "/audio/mock.mp3", answerKeysReady: true },
  { skill: "reading", questionCount: 40, answerKeysReady: true },
  { skill: "writing", questionCount: 2, promptsReady: true },
  { skill: "speaking", questionCount: 3, promptsReady: true, parts: ["Part 1", "Part 2", "Part 3"] },
] });
assert(complete.canPublish, "Complete mock test should pass publish validation.");
assert(complete.missing.length === 0, "Complete mock test should have no missing requirements.");
console.log("Mock publish validator guard passed.");
