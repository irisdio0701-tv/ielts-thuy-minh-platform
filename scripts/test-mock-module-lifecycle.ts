import { prisma } from "../src/lib/prisma";
import { submitMockTestModule } from "../src/modules/mock-test/mockTestSessionDb";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function modulesJson() {
  return JSON.stringify({
    modules: {
      listening: { status: "listening_in_progress", startedAt: new Date().toISOString() },
      reading: { status: "not_started" },
      writing: { status: "not_started" },
      speaking: { status: "not_started" },
    },
    moduleOrder: ["listening", "reading", "writing", "speaking"],
  });
}

async function main() {
  const suffix = Date.now();
  const user = await prisma.user.create({ data: { email: `codex-mock-module-${suffix}@example.test`, name: "Codex Mock Module", role: "student" } });
  const mock = await prisma.prodMockTest.create({ data: { title: `Module Gate ${suffix}`, testType: "academic", status: "published" } });
  const sections = await Promise.all([
    prisma.prodMockTestSection.create({ data: { mockTestId: mock.id, skill: "listening", title: "Listening", timeLimitMinutes: 30, sortOrder: 1 } }),
    prisma.prodMockTestSection.create({ data: { mockTestId: mock.id, skill: "reading", title: "Reading", timeLimitMinutes: 60, sortOrder: 2 } }),
    prisma.prodMockTestSection.create({ data: { mockTestId: mock.id, skill: "writing", title: "Writing", timeLimitMinutes: 60, sortOrder: 3 } }),
    prisma.prodMockTestSection.create({ data: { mockTestId: mock.id, skill: "speaking", title: "Speaking", timeLimitMinutes: 15, sortOrder: 4 } }),
  ]);
  const session = await prisma.prodTestSession.create({
    data: { studentId: user.id, mockTestId: mock.id, status: "listening_in_progress", currentSection: "listening", timeRemaining: 1800, metadataJson: modulesJson() },
  });
  try {
    const blocked = await submitMockTestModule({ studentId: user.id, sessionId: session.id, skill: "reading" });
    assert(!blocked.ok && blocked.code === "MODULE_ORDER_BLOCKED", "Reading should be blocked before Listening submission");

    const listening = await submitMockTestModule({ studentId: user.id, sessionId: session.id, skill: "listening" });
    assert(listening.ok && listening.data.currentSection === "reading", "Submitting Listening should unlock Reading");

    const reading = await submitMockTestModule({ studentId: user.id, sessionId: session.id, skill: "reading" });
    assert(reading.ok && reading.data.currentSection === "writing", "Submitting Reading should unlock Writing");

    const writing = await submitMockTestModule({ studentId: user.id, sessionId: session.id, skill: "writing" });
    assert(writing.ok && writing.data.currentSection === "speaking" && writing.data.feedbackStatus === "pending", "Writing should become feedback pending and unlock Speaking");

    const speaking = await submitMockTestModule({ studentId: user.id, sessionId: session.id, skill: "speaking" });
    assert(speaking.ok && speaking.data.reviewAvailable, "Submitting Speaking should unlock final review");
  } finally {
    await prisma.prodStudentAnswer.deleteMany({ where: { sessionId: session.id } });
    await prisma.prodTestSession.deleteMany({ where: { id: session.id } });
    await prisma.prodMockTestSection.deleteMany({ where: { mockTestId: mock.id } });
    await prisma.prodMockTest.deleteMany({ where: { id: mock.id } });
    await prisma.user.deleteMany({ where: { id: user.id } });
    await prisma.$disconnect();
  }
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
