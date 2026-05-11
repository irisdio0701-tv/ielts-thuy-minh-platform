import { prisma } from "@/lib/prisma";
import { getServerUserId } from "@/lib/auth/serverRole";
import { getAnswerKeyCoverageReport } from "@/modules/question-bank/answerKeySystem";
import { buildContentQaSummary } from "@/modules/review/contentReviewSystem";
import { getListeningQaDashboard } from "@/modules/listening/contentSystem";
import { getReadingPassageAdminSummary } from "@/modules/reading/passageDb";
import { getQuestionBankSummary } from "@/modules/question-bank/ieltsQuestionBank";

const tableExistenceCache = new Map<string, boolean>();

async function tableExists(tableName: string) {
  if (tableExistenceCache.has(tableName)) return tableExistenceCache.get(tableName) as boolean;
  try {
    const rows = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
      "SELECT name FROM sqlite_master WHERE type='table' AND name=?",
      tableName,
    );
    const exists = rows.length > 0;
    tableExistenceCache.set(tableName, exists);
    return exists;
  } catch {
    tableExistenceCache.set(tableName, true);
    return true;
  }
}

async function countSafely(delegate: any, args?: unknown, tableName?: string) {
  try {
    if (tableName && !(await tableExists(tableName))) return 0;
    return await delegate.count(args as never);
  } catch {
    return 0;
  }
}

async function findManySafely<T>(delegate: any, args?: unknown, tableName?: string): Promise<T[]> {
  try {
    if (tableName && !(await tableExists(tableName))) return [];
    return await delegate.findMany(args as never);
  } catch {
    return [];
  }
}

async function countPersistedQuestions() {
  const [prod, content, reading, listening] = await Promise.all([
    countSafely(prisma.prodQuestionBankItem, undefined, "ProdQuestionBankItem"),
    countSafely(prisma.contentItem, undefined, "ContentItem"),
    countSafely(prisma.readingQuestion, undefined, "ReadingQuestion"),
    countSafely(prisma.listeningQuestion, undefined, "ListeningQuestion"),
  ]);
  return prod + content + reading + listening;
}

async function countPublishedQuestions() {
  const [prod, content, reading, listening] = await Promise.all([
    countSafely(prisma.prodQuestionBankItem, { where: { publishStatus: "published" } }, "ProdQuestionBankItem"),
    countSafely(prisma.contentItem, { where: { publicationStatus: "published" } }, "ContentItem"),
    countSafely(prisma.readingQuestion, { where: { publicationStatus: "published" } }, "ReadingQuestion"),
    countSafely(prisma.listeningQuestion, { where: { publicationStatus: "published" } }, "ListeningQuestion"),
  ]);
  return prod + content + reading + listening;
}

async function countDraftQuestions() {
  const [prod, content, reading, listening] = await Promise.all([
    countSafely(prisma.prodQuestionBankItem, { where: { publishStatus: "draft" } }, "ProdQuestionBankItem"),
    countSafely(prisma.contentItem, { where: { publicationStatus: { contains: "draft" } } }, "ContentItem"),
    countSafely(prisma.readingQuestion, { where: { publicationStatus: { contains: "draft" } } }, "ReadingQuestion"),
    countSafely(prisma.listeningQuestion, { where: { publicationStatus: { contains: "draft" } } }, "ListeningQuestion"),
  ]);
  return prod + content + reading + listening;
}

async function countPendingQuestions() {
  const [prod, content] = await Promise.all([
    countSafely(prisma.prodQuestionBankItem, { where: { reviewStatus: { in: ["pending_review", "needs_review"] } } }, "ProdQuestionBankItem"),
    countSafely(prisma.contentItem, { where: { reviewStatus: { in: ["pending_review", "needs_review", "draft_for_human_review"] } } }, "ContentItem"),
  ]);
  return prod + content;
}

export async function getAdminDashboardData() {
  const questionBank = getQuestionBankSummary();
  const answerKeys = getAnswerKeyCoverageReport(questionBank.totalQuestions);
  const contentQa = buildContentQaSummary();
  const listeningQa = getListeningQaDashboard();
  const readingPassageSummary = await getReadingPassageAdminSummary();
  const readingQa = readingPassageSummary.report;
  const [
    totalStudents,
    activeStudents,
    totalTeachers,
    totalQuestions,
    publishedQuestions,
    draftQuestions,
    pendingReviewQuestions,
    mockTestsCompleted,
    speakingSubmissions,
    writingSubmissions,
    persistedAnswerKeys,
  ] = await Promise.all([
    countSafely(prisma.user, { where: { role: "student" } }, "User"),
    countSafely(prisma.user, { where: { role: "student", status: "active" } }, "User"),
    countSafely(prisma.user, { where: { role: "teacher" } }, "User"),
    countPersistedQuestions(),
    countPublishedQuestions(),
    countDraftQuestions(),
    countPendingQuestions(),
    countSafely(prisma.prodTestSession, { where: { status: { in: ["submitted", "scored", "reviewed"] } } }, "ProdTestSession"),
    countSafely(prisma.prodSpeakingSubmission, undefined, "ProdSpeakingSubmission"),
    countSafely(prisma.prodWritingSubmission, undefined, "ProdWritingSubmission"),
    countSafely(prisma.prodAnswerKey, undefined, "ProdAnswerKey"),
  ]);

  const missingDbAnswerKeys = Math.max(0, totalQuestions - persistedAnswerKeys);

  return {
    total_students: totalStudents,
    active_students: activeStudents,
    total_teachers: totalTeachers,
    total_questions: totalQuestions,
    generated_question_universe: questionBank.totalQuestions,
    published_questions: publishedQuestions,
    draft_questions: draftQuestions,
    pending_review_questions: pendingReviewQuestions || contentQa.pending_review,
    mock_tests_completed: mockTestsCompleted,
    speaking_submissions: speakingSubmissions,
    writing_submissions: writingSubmissions,
    content_issues: contentQa.blocked_by_missing_audio,
    missing_answer_keys: missingDbAnswerKeys || (answerKeys.blocked_from_publishing === 0 ? 0 : answerKeys.total_questions - answerKeys.answer_key_records),
    missing_audio: listeningQa.audio_missing,
    system_health_warnings: [
      totalQuestions === 0 ? "No persisted production questions are stored in the database yet; generated practice content remains separate from published content." : "Persisted question records are available.",
      listeningQa.audio_missing > 0 ? "Some concrete Listening questions still do not have rendered audio." : "Listening audio coverage is complete for concrete Listening records.",
      "Teacher verification is required before generated content is production-published.",
    ],
    readingQa,
    contentQa,
    answerKeys,
  };
}

export async function getTeacherDashboardData() {
  const teacherId = getServerUserId();
  const teacherCourses = teacherId
    ? await findManySafely<{ id: string }>(prisma.prodCourse, { where: { teacherId }, select: { id: true } }, "ProdCourse")
    : [];
  const teacherCourseIds = teacherCourses.map((course) => course.id);
  const [assignedStudents, writingReviews, speakingReviews, answerKeyIssues] = await Promise.all([
    teacherCourseIds.length ? countSafely(prisma.prodCourseEnrollment, { where: { courseId: { in: teacherCourseIds } } }, "ProdCourseEnrollment") : Promise.resolve(0),
    countSafely(prisma.writingTeacherReview, { where: { reviewStatus: { contains: "pending" } } }, "WritingTeacherReview"),
    countSafely(prisma.speakingTeacherReview, { where: { reviewStatus: { contains: "pending" } } }, "SpeakingTeacherReview"),
    countSafely(prisma.prodAnswerKey, { where: { verificationStatus: { in: ["auto_generated", "needs_review", "unverified"] } } }, "ProdAnswerKey"),
  ]);

  return {
    assigned_students: assignedStudents,
    assigned_courses: teacherCourses.length,
    writing_reviews_pending: writingReviews,
    speaking_reviews_pending: speakingReviews,
    answer_key_issues: answerKeyIssues,
    review_queue: [
      `${writingReviews} writing submissions awaiting review`,
      `${speakingReviews} speaking recordings awaiting review`,
      `${answerKeyIssues} answer keys requiring verification`,
      "Imported content remains blocked until review approval.",
    ],
    course_progress: [],
    empty_state: assignedStudents === 0 ? "No assigned students are available yet. Assign students to a teacher to activate this dashboard." : "Assigned students are available for review.",
  };
}

export async function getStudentDashboardData() {
  const studentId = getServerUserId();
  const [courses, attempts, feedback, writingSubmissions, speakingSubmissions] = await Promise.all([
    studentId ? countSafely(prisma.prodCourseEnrollment, { where: { studentId, status: "active" } }, "ProdCourseEnrollment") : Promise.resolve(0),
    studentId ? countSafely(prisma.studentAttempt, { where: { studentId } }, "StudentAttempt") : Promise.resolve(0),
    studentId ? countSafely(prisma.prodTeacherFeedback, { where: { studentId, visibleToStudent: true } }, "ProdTeacherFeedback") : Promise.resolve(0),
    studentId ? countSafely(prisma.prodWritingSubmission, { where: { studentId } }, "ProdWritingSubmission") : Promise.resolve(0),
    studentId ? countSafely(prisma.prodSpeakingSubmission, { where: { studentId } }, "ProdSpeakingSubmission") : Promise.resolve(0),
  ]);

  const recommended = attempts === 0
    ? "Start with a Reading diagnostic or a Listening practice set to establish your baseline."
    : "Continue the skill with the lowest recent score, then review teacher feedback before the next mock test.";

  return {
    courses,
    recommended_next_practice: recommended,
    completed_tasks: attempts,
    teacher_feedback: feedback,
    writing_submissions: writingSubmissions,
    speaking_submissions: speakingSubmissions,
    empty_state: courses === 0 ? "No enrolled courses are available yet." : "Your enrolled courses are ready.",
  };
}
