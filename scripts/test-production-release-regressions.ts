import { prisma } from "../src/lib/prisma";
import { getImportedQuestionBankItems } from "../src/modules/question-bank/ieltsQuestionBank";
import { publishMockTestAfterValidation } from "../src/modules/mock-test/mockTestComposerDb";
import { getMockTestSessionDetail, submitMockTestModule } from "../src/modules/mock-test/mockTestSessionDb";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function takeIds(skill: string, count: number) {
  const ids = getImportedQuestionBankItems()
    .filter((item) => item.skill === skill)
    .slice(0, count)
    .map((item) => item.id);
  assert(ids.length === count, `Expected ${count} ${skill} items for regression setup.`);
  return ids;
}

async function main() {
  const suffix = Date.now();
  const student = await prisma.user.create({ data: { email: `codex-prod-regression-${suffix}@example.test`, name: "Prod Regression", role: "student" } });
  const mock = await prisma.prodMockTest.create({ data: { title: `Prod Regression ${suffix}`, testType: "academic_full", status: "draft" } });
  const listeningIds = takeIds("listening", 40);
  const readingIds = takeIds("reading", 40);
  const writingIds = takeIds("writing", 2);
  const speakingIds = takeIds("speaking", 3);

  const sections = await Promise.all([
    prisma.prodMockTestSection.create({ data: { mockTestId: mock.id, skill: "listening", title: "Listening", timeLimitMinutes: 30, sortOrder: 1, settingsJson: JSON.stringify({ audioUrl: "/audio/not-approved.mp3", audioStatus: "needs_review", audioScript: "Short listening script for regression." }) } }),
    prisma.prodMockTestSection.create({ data: { mockTestId: mock.id, skill: "reading", title: "Reading", timeLimitMinutes: 60, sortOrder: 2 } }),
    prisma.prodMockTestSection.create({ data: { mockTestId: mock.id, skill: "writing", title: "Writing", timeLimitMinutes: 60, sortOrder: 3, settingsJson: JSON.stringify({ promptsReady: true }) } }),
    prisma.prodMockTestSection.create({ data: { mockTestId: mock.id, skill: "speaking", title: "Speaking Part 1 Part 2 Part 3", timeLimitMinutes: 15, sortOrder: 4, settingsJson: JSON.stringify({ parts: ["part1", "part2", "part3"], promptsReady: true }) } }),
  ]);

  const links = [
    ...listeningIds.map((questionId, index) => ({ mockTestId: mock.id, sectionId: sections[0].id, questionId, sortOrder: index + 1 })),
    ...readingIds.map((questionId, index) => ({ mockTestId: mock.id, sectionId: sections[1].id, questionId, sortOrder: index + 1 })),
    ...writingIds.map((questionId, index) => ({ mockTestId: mock.id, sectionId: sections[2].id, questionId, sortOrder: index + 1 })),
    ...speakingIds.map((questionId, index) => ({ mockTestId: mock.id, sectionId: sections[3].id, questionId, sortOrder: index + 1 })),
  ];
  await prisma.prodMockTestQuestion.createMany({ data: links });

  const session = await prisma.prodTestSession.create({
    data: {
      studentId: student.id,
      mockTestId: mock.id,
      status: "listening_in_progress",
      currentSection: "listening",
      timeRemaining: 1800,
      metadataJson: JSON.stringify({
        modules: {
          listening: { status: "listening_in_progress", startedAt: new Date().toISOString() },
          reading: { status: "not_started" },
          writing: { status: "not_started" },
          speaking: { status: "not_started" },
        },
        moduleOrder: ["listening", "reading", "writing", "speaking"],
      }),
    },
  });

  try {
    const publish = await publishMockTestAfterValidation(mock.id, "codex-admin");
    assert(!publish.ok, "Unapproved Listening audio must block persisted mock-test publishing.");
    assert(publish.blockers.some((item) => item.toLowerCase().includes("audio")), "Publish blockers should name the Listening audio issue.");

    const preSubmit = await getMockTestSessionDetail({ studentId: student.id, sessionId: session.id });
    assert(preSubmit, "Session detail should load before submit.");
    const preListening = preSubmit.sections.find((section) => section.skill === "listening")?.questions[0] as { transcript?: string | null; correctAnswer?: unknown };
    assert(preListening?.transcript == null, "Listening transcript must be hidden before module submit.");
    assert(preListening?.correctAnswer == null, "Listening answer key must be hidden before module submit.");

    const submitted = await submitMockTestModule({ studentId: student.id, sessionId: session.id, skill: "listening" });
    assert(submitted.ok, "Listening module submit should succeed in regression setup.");
    const postSubmit = await getMockTestSessionDetail({ studentId: student.id, sessionId: session.id });
    const postListening = postSubmit?.sections.find((section) => section.skill === "listening")?.questions[0] as { transcript?: string | null; correctAnswer?: unknown };
    assert(postListening?.correctAnswer !== null, "Listening answer key may unlock after module submit.");
  } finally {
    await prisma.prodStudentAnswer.deleteMany({ where: { sessionId: session.id } });
    await prisma.prodTestSession.deleteMany({ where: { id: session.id } });
    await prisma.prodMockTestQuestion.deleteMany({ where: { mockTestId: mock.id } });
    await prisma.prodMockTestSection.deleteMany({ where: { mockTestId: mock.id } });
    await prisma.prodMockTest.deleteMany({ where: { id: mock.id } });
    await prisma.user.deleteMany({ where: { id: student.id } });
    await prisma.$disconnect();
  }
}

main().then(() => {
  console.log("Production release regression checks passed.");
}).catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
