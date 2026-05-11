import { prisma } from "@/lib/prisma";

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

async function findManySafely<T>(delegate: any, args: unknown, tableName: string): Promise<T[]> {
  try {
    if (!(await tableExists(tableName))) return [];
    return await delegate.findMany(args as never);
  } catch {
    return [];
  }
}

async function countSafely(delegate: any, args: unknown, tableName: string): Promise<number> {
  try {
    if (!(await tableExists(tableName))) return 0;
    return await delegate.count(args as never);
  } catch {
    return 0;
  }
}

function toIso(value: Date | string | null | undefined) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : value;
}

function average(values: Array<number | null | undefined>) {
  const usable = values.filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  if (!usable.length) return null;
  return Math.round((usable.reduce((sum, value) => sum + value, 0) / usable.length) * 100) / 100;
}

function humanSkill(value: string | null | undefined) {
  const normalized = String(value || "General").toLowerCase();
  if (normalized.includes("listen")) return "Listening";
  if (normalized.includes("read")) return "Reading";
  if (normalized.includes("speak")) return "Speaking";
  if (normalized.includes("writ")) return "Writing";
  if (normalized.includes("vocab")) return "Vocabulary";
  if (normalized.includes("grammar")) return "Grammar";
  return normalized.replace(/(^|[_ -])\w/g, (match) => match.toUpperCase()).replace(/[_-]/g, " ");
}

type TeacherRole = "teacher" | "admin" | "super_admin" | string;

type CourseRow = { id: string; title: string; module: string; targetBand: number | null; status: string; teacherId: string | null };
type EnrollmentRow = { id: string; courseId: string; studentId: string; status: string; createdAt: Date };
type UserRow = { id: string; name: string | null; email: string; status: string; lastLoginAt: Date | null; createdAt: Date };
type AttemptRow = { id: string; studentId: string; skill: string; mode: string; startedAt: Date; submittedAt: Date | null; rawScore: number | null; maxScore: number | null; estimatedBand: number | null };
type WritingRow = { id: string; studentId: string; estimatedBand: number | null; teacherReviewStatus: string; submittedAt: Date; wordCount: number; feedbackSummary: string | null };
type SpeakingRow = { id: string; studentId: string; estimatedBand: number | null; reviewStatus: string; createdAt: Date; duration: number; feedbackSummary: string | null };
type WritingReviewRow = { id: string; submissionId: string; studentId: string; teacherId: string; aiOverallBand: number | null; teacherOverallBand: number; reviewStatus: string; sendToStudent: boolean; updatedAt: Date };
type SpeakingReviewRow = { id: string; recordingId: string; studentId: string; teacherId: string; aiOverallBand: number | null; teacherOverallBand: number; reviewStatus: string; sendToStudent: boolean; updatedAt: Date };
type FeedbackRow = { id: string; studentId: string; submissionType: string; visibleToStudent: boolean; createdAt: Date };

type TeacherAnalyticsSource = Awaited<ReturnType<typeof getTeacherAnalyticsSourceData>>;

export async function getTeacherAnalyticsSourceData(teacherId: string, role: TeacherRole) {
  const isTeacher = role === "teacher";
  const courses = await findManySafely<CourseRow>(
    prisma.prodCourse,
    { where: isTeacher ? { teacherId } : {}, orderBy: { updatedAt: "desc" }, take: 100 },
    "ProdCourse",
  );
  const courseIds = courses.map((course) => course.id);
  const enrollments = courseIds.length
    ? await findManySafely<EnrollmentRow>(
      prisma.prodCourseEnrollment,
      { where: { courseId: { in: courseIds }, status: { in: ["active", "enrolled"] } }, orderBy: { createdAt: "desc" }, take: 500 },
      "ProdCourseEnrollment",
    )
    : [];
  const studentIds = Array.from(new Set(enrollments.map((item) => item.studentId)));
  const studentWhere = studentIds.length ? { id: { in: studentIds } } : { id: { in: [] as string[] } };
  const reviewTeacherWhere = isTeacher ? { teacherId } : {};

  const [students, attempts, writingSubmissions, speakingSubmissions, writingReviews, speakingReviews, feedback, answerKeyIssues] = await Promise.all([
    findManySafely<UserRow>(
      prisma.user,
      { where: studentWhere, orderBy: { createdAt: "desc" }, take: 500 },
      "User",
    ),
    studentIds.length
      ? findManySafely<AttemptRow>(
        prisma.studentAttempt,
        { where: { studentId: { in: studentIds } }, orderBy: { startedAt: "desc" }, take: 1000 },
        "StudentAttempt",
      )
      : Promise.resolve([]),
    studentIds.length
      ? findManySafely<WritingRow>(
        prisma.prodWritingSubmission,
        { where: { studentId: { in: studentIds } }, orderBy: { submittedAt: "desc" }, take: 500 },
        "ProdWritingSubmission",
      )
      : Promise.resolve([]),
    studentIds.length
      ? findManySafely<SpeakingRow>(
        prisma.prodSpeakingSubmission,
        { where: { studentId: { in: studentIds } }, orderBy: { createdAt: "desc" }, take: 500 },
        "ProdSpeakingSubmission",
      )
      : Promise.resolve([]),
    findManySafely<WritingReviewRow>(
      prisma.writingTeacherReview,
      { where: reviewTeacherWhere, orderBy: { updatedAt: "desc" }, take: 500 },
      "WritingTeacherReview",
    ),
    findManySafely<SpeakingReviewRow>(
      prisma.speakingTeacherReview,
      { where: reviewTeacherWhere, orderBy: { updatedAt: "desc" }, take: 500 },
      "SpeakingTeacherReview",
    ),
    studentIds.length
      ? findManySafely<FeedbackRow>(
        prisma.prodTeacherFeedback,
        { where: { studentId: { in: studentIds } }, orderBy: { createdAt: "desc" }, take: 500 },
        "ProdTeacherFeedback",
      )
      : Promise.resolve([]),
    countSafely(
      prisma.prodAnswerKey,
      { where: { verificationStatus: { in: ["auto_generated", "needs_review", "unverified"] } } },
      "ProdAnswerKey",
    ),
  ]);

  return {
    courses,
    enrollments,
    students,
    attempts,
    writingSubmissions,
    speakingSubmissions,
    writingReviews,
    speakingReviews,
    feedback,
    answerKeyIssues,
  };
}

function studentMetrics(data: TeacherAnalyticsSource, studentId: string) {
  const attempts = data.attempts.filter((item) => item.studentId === studentId);
  const writing = data.writingSubmissions.filter((item) => item.studentId === studentId);
  const speaking = data.speakingSubmissions.filter((item) => item.studentId === studentId);
  const feedback = data.feedback.filter((item) => item.studentId === studentId && item.visibleToStudent);
  const bands = [
    ...attempts.map((item) => item.estimatedBand),
    ...writing.map((item) => item.estimatedBand),
    ...speaking.map((item) => item.estimatedBand),
  ];
  const latestDates = [
    ...attempts.map((item) => item.submittedAt || item.startedAt),
    ...writing.map((item) => item.submittedAt),
    ...speaking.map((item) => item.createdAt),
    ...feedback.map((item) => item.createdAt),
  ].filter(Boolean).sort((a, b) => b.getTime() - a.getTime());

  return {
    attempts: attempts.length,
    submittedAttempts: attempts.filter((item) => item.submittedAt).length,
    writingSubmissions: writing.length,
    speakingSubmissions: speaking.length,
    releasedFeedback: feedback.length,
    averageBand: average(bands),
    latestActivityAt: toIso(latestDates[0]),
  };
}

function buildAssignedStudents(data: TeacherAnalyticsSource) {
  const coursesByStudent = new Map<string, CourseRow[]>();
  for (const enrollment of data.enrollments) {
    const course = data.courses.find((item) => item.id === enrollment.courseId);
    if (!course) continue;
    const rows = coursesByStudent.get(enrollment.studentId) || [];
    rows.push(course);
    coursesByStudent.set(enrollment.studentId, rows);
  }

  return data.students.map((student) => ({
    id: student.id,
    name: student.name || student.email,
    email: student.email,
    status: student.status,
    lastLoginAt: toIso(student.lastLoginAt),
    enrolledCourses: (coursesByStudent.get(student.id) || []).map((course) => ({
      id: course.id,
      title: course.title,
      module: course.module,
      targetBand: course.targetBand,
      status: course.status,
    })),
    metrics: studentMetrics(data, student.id),
  }));
}

function buildSkillTrends(data: TeacherAnalyticsSource) {
  const skillMap = new Map<string, { attempts: number; submitted: number; raw: number; max: number; bands: number[] }>();
  for (const attempt of data.attempts) {
    const skill = humanSkill(attempt.skill);
    const row = skillMap.get(skill) || { attempts: 0, submitted: 0, raw: 0, max: 0, bands: [] };
    row.attempts += 1;
    if (attempt.submittedAt) row.submitted += 1;
    if (typeof attempt.rawScore === "number") row.raw += attempt.rawScore;
    if (typeof attempt.maxScore === "number") row.max += attempt.maxScore;
    if (typeof attempt.estimatedBand === "number") row.bands.push(attempt.estimatedBand);
    skillMap.set(skill, row);
  }

  for (const submission of data.writingSubmissions) {
    const row = skillMap.get("Writing") || { attempts: 0, submitted: 0, raw: 0, max: 0, bands: [] };
    row.attempts += 1;
    row.submitted += 1;
    if (typeof submission.estimatedBand === "number") row.bands.push(submission.estimatedBand);
    skillMap.set("Writing", row);
  }

  for (const submission of data.speakingSubmissions) {
    const row = skillMap.get("Speaking") || { attempts: 0, submitted: 0, raw: 0, max: 0, bands: [] };
    row.attempts += 1;
    row.submitted += 1;
    if (typeof submission.estimatedBand === "number") row.bands.push(submission.estimatedBand);
    skillMap.set("Speaking", row);
  }

  return Array.from(skillMap.entries()).map(([skill, row]) => ({
    skill,
    attempts: row.attempts,
    submittedRecords: row.submitted,
    averageBand: average(row.bands),
    rawScorePercent: row.max ? Math.round((row.raw / row.max) * 100) : null,
  })).sort((a, b) => a.skill.localeCompare(b.skill));
}

function buildAtRiskStudents(data: TeacherAnalyticsSource) {
  return buildAssignedStudents(data)
    .map((student) => {
      const reasons: string[] = [];
      if (student.metrics.attempts === 0 && student.metrics.writingSubmissions + student.metrics.speakingSubmissions === 0) reasons.push("No persisted practice or submission evidence yet.");
      if (typeof student.metrics.averageBand === "number" && student.metrics.averageBand < 5.5) reasons.push(`Average band evidence is ${student.metrics.averageBand}, below the minimum intervention threshold.`);
      if (!student.metrics.latestActivityAt) reasons.push("No recent activity timestamp is available.");
      if (student.metrics.releasedFeedback === 0 && student.metrics.writingSubmissions + student.metrics.speakingSubmissions > 0) reasons.push("Submissions exist but no released teacher feedback is visible yet.");
      return { ...student, riskReasons: reasons, riskLevel: reasons.length >= 2 ? "high" : reasons.length === 1 ? "medium" : "low" };
    })
    .filter((student) => student.riskReasons.length > 0)
    .sort((a, b) => b.riskReasons.length - a.riskReasons.length);
}

function buildReviewQueue(data: TeacherAnalyticsSource) {
  const writing = data.writingReviews.map((item) => ({
    id: item.id,
    type: "Writing",
    studentId: item.studentId,
    submissionId: item.submissionId,
    aiScore: item.aiOverallBand,
    teacherScore: item.teacherOverallBand,
    status: item.reviewStatus,
    releasedToStudent: item.sendToStudent,
    updatedAt: toIso(item.updatedAt),
  }));
  const speaking = data.speakingReviews.map((item) => ({
    id: item.id,
    type: "Speaking",
    studentId: item.studentId,
    submissionId: item.recordingId,
    aiScore: item.aiOverallBand,
    teacherScore: item.teacherOverallBand,
    status: item.reviewStatus,
    releasedToStudent: item.sendToStudent,
    updatedAt: toIso(item.updatedAt),
  }));
  return [...writing, ...speaking].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}

export async function getTeacherAnalyticsReport(teacherId: string, role: TeacherRole, section: string) {
  const data = await getTeacherAnalyticsSourceData(teacherId, role);
  const assignedStudents = buildAssignedStudents(data);
  const skillTrends = buildSkillTrends(data);
  const reviewQueue = buildReviewQueue(data);
  const atRiskStudents = buildAtRiskStudents(data);
  const metrics = {
    assignedStudents: assignedStudents.length,
    assignedCourses: data.courses.length,
    activeEnrollments: data.enrollments.length,
    attempts: data.attempts.length,
    writingSubmissions: data.writingSubmissions.length,
    speakingSubmissions: data.speakingSubmissions.length,
    pendingWritingReviews: data.writingReviews.filter((item) => item.reviewStatus !== "teacher_reviewed").length,
    pendingSpeakingReviews: data.speakingReviews.filter((item) => item.reviewStatus !== "teacher_reviewed").length,
    answerKeyIssues: data.answerKeyIssues,
    atRiskStudents: atRiskStudents.length,
  };
  const base = {
    teacherId,
    role,
    source: "persisted_teacher_assignment_records",
    generatedAt: new Date().toISOString(),
    metrics,
    empty_state: assignedStudents.length === 0 ? "No assigned students are available yet. Assign students to a teacher-owned course to activate this report." : null,
  };

  if (section === "students") return { ...base, section: "assigned students", items: assignedStudents };
  if (section === "progress") return { ...base, section: "student progress", items: skillTrends, skill_trends: skillTrends, students: assignedStudents };
  if (section === "reviews") return { ...base, section: "teacher reviews", items: reviewQueue, review_queue: reviewQueue };
  if (section === "at-risk-students") return { ...base, section: "at-risk students", items: atRiskStudents, at_risk_students: atRiskStudents };

  return { ...base, section: "teacher analytics", items: skillTrends, students: assignedStudents, at_risk_students: atRiskStudents, review_queue: reviewQueue };
}
