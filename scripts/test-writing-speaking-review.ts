import { prisma } from "../src/lib/prisma";
import { submitTeacherFeedback } from "../src/modules/review/teacherReviewDb";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function main() {
  const suffix = Date.now();
  const student = await prisma.user.create({ data: { email: `codex-review-student-${suffix}@example.test`, name: "Review Student", role: "student" } });
  const teacher = await prisma.user.create({ data: { email: `codex-review-teacher-${suffix}@example.test`, name: "Review Teacher", role: "teacher" } });
  const writing = await prisma.prodWritingSubmission.create({
    data: {
      studentId: student.id,
      taskId: "writing-task-review-test",
      responseText: "This is a persisted writing response for teacher review workflow testing.",
      wordCount: 10,
      scoredBy: "deterministic_practice_estimate",
      teacherReviewStatus: "pending",
    },
  });
  const speaking = await prisma.prodSpeakingSubmission.create({
    data: {
      studentId: student.id,
      questionId: "speaking-part-2-review-test",
      transcript: "This is a speaking transcript for teacher review workflow testing.",
      duration: 60,
      scoredBy: "teacher_pending",
      reviewStatus: "pending",
    },
  });
  try {
    const writingFeedback = await submitTeacherFeedback({ teacherId: teacher.id, submissionId: writing.id, submissionType: "writing", feedbackText: "Clear feedback for Writing.", visibleToStudent: true });
    assert(writingFeedback.visibleToStudent, "Writing feedback should be visible to student");
    const updatedWriting = await prisma.prodWritingSubmission.findUnique({ where: { id: writing.id } });
    assert(updatedWriting?.teacherReviewStatus === "teacher_reviewed", "Writing submission should be marked reviewed");

    const speakingFeedback = await submitTeacherFeedback({ teacherId: teacher.id, submissionId: speaking.id, submissionType: "speaking", feedbackText: "Clear feedback for Speaking.", visibleToStudent: true });
    assert(speakingFeedback.visibleToStudent, "Speaking feedback should be visible to student");
    const updatedSpeaking = await prisma.prodSpeakingSubmission.findUnique({ where: { id: speaking.id } });
    assert(updatedSpeaking?.reviewStatus === "teacher_reviewed", "Speaking submission should be marked reviewed");

    const visible = await prisma.prodTeacherFeedback.findMany({ where: { studentId: student.id, visibleToStudent: true } });
    assert(visible.length >= 2, "Learner should have visible reviewed feedback records");
  } finally {
    await prisma.prodTeacherFeedback.deleteMany({ where: { studentId: student.id } });
    await prisma.prodWritingSubmission.deleteMany({ where: { id: writing.id } });
    await prisma.prodSpeakingSubmission.deleteMany({ where: { id: speaking.id } });
    await prisma.user.deleteMany({ where: { id: { in: [student.id, teacher.id] } } });
    await prisma.$disconnect();
  }
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
