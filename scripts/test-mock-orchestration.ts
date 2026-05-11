import { validateMockTestShapeForPublish } from "../src/modules/mock-test/mockTestPublishValidator";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const invalid = validateMockTestShapeForPublish({
  id: "invalid",
  title: "Incomplete mock",
  status: "published",
  sections: [
    { skill: "reading", questionCount: 40, answerKeysReady: true },
    { skill: "listening", questionCount: 40, audioApproved: false, answerKeysReady: true },
    { skill: "writing", questionCount: 1, promptsReady: true },
    { skill: "speaking", questionCount: 3, parts: ["part1", "part2"], promptsReady: true },
  ],
});
assert(!invalid.canPublish, "Incomplete mock must not publish");
assert(invalid.missing.some((item) => item.includes("audio")), "Missing approved audio should be reported");
assert(invalid.missing.some((item) => item.includes("Writing")), "Missing writing task should be reported");
assert(invalid.missing.some((item) => item.includes("PART3")), "Missing speaking part 3 should be reported");

const valid = validateMockTestShapeForPublish({
  id: "valid",
  title: "Complete mock",
  status: "published",
  sections: [
    { skill: "listening", questionCount: 40, audioApproved: true, audioUrl: "/audio/mock.mp3", answerKeysReady: true },
    { skill: "reading", questionCount: 40, answerKeysReady: true },
    { skill: "writing", questionCount: 2, promptsReady: true },
    { skill: "speaking", questionCount: 3, parts: ["part1", "part2", "part3"], promptsReady: true },
  ],
});
assert(valid.canPublish, "Complete mock should pass publish validation");
assert(valid.moduleStatus.listening.audioApproved, "Listening audio readiness should be tracked");
assert(valid.moduleStatus.reading.answerKeysReady, "Reading key readiness should be tracked");
console.log("Mock orchestration validator checks passed.");
