import { getServerRole, getServerUserId } from "@/lib/auth/serverRole";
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

function parseObject(value: string | null | undefined): Record<string, unknown> {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function parseArray(value: string | null | undefined): unknown[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function toIso(value: Date | string | null | undefined) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : value;
}

export async function getAcademyOperationsSummary() {
  const [academyCourses, productionCourses, cohorts, bookings, liveClasses, assignments, enrollments] = await Promise.all([
    findManySafely<{
      id: string;
      organisationId: string | null;
      title: string;
      status: string;
      weeks: number;
      syllabusJson: string;
      metadataJson: string;
      createdAt: Date;
      updatedAt: Date;
    }>(prisma.academyCourse, { orderBy: { updatedAt: "desc" }, take: 50 }, "AcademyCourse"),
    findManySafely<{
      id: string;
      title: string;
      module: string;
      targetBand: number | null;
      status: string;
      teacherId: string | null;
      startsAt: Date | null;
      endsAt: Date | null;
      metadataJson: string;
      createdAt: Date;
      updatedAt: Date;
    }>(prisma.prodCourse, { orderBy: { updatedAt: "desc" }, take: 50 }, "ProdCourse"),
    findManySafely<{
      id: string;
      courseId: string;
      name: string;
      teacherId: string | null;
      status: string;
      metadataJson: string;
      createdAt: Date;
      updatedAt: Date;
    }>(prisma.academyCohort, { orderBy: { updatedAt: "desc" }, take: 50 }, "AcademyCohort"),
    findManySafely<{
      id: string;
      teacherId: string;
      studentId: string;
      sessionType: string;
      status: string;
      startsAt: Date;
      endsAt: Date | null;
      timezone: string;
      notes: string | null;
      metadataJson: string;
      createdAt: Date;
      updatedAt: Date;
    }>(prisma.teacherBooking, { orderBy: { startsAt: "asc" }, take: 50 }, "TeacherBooking"),
    findManySafely<{
      id: string;
      title: string;
      hostTeacherId: string | null;
      status: string;
      startsAt: Date | null;
      replayUrl: string | null;
      resourcesJson: string;
      metadataJson: string;
      createdAt: Date;
      updatedAt: Date;
    }>(prisma.liveClassEvent, { orderBy: { startsAt: "asc" }, take: 50 }, "LiveClassEvent"),
    findManySafely<{
      id: string;
      title: string;
      assignedById: string;
      cohortId: string | null;
      studentId: string | null;
      dueAt: Date | null;
      status: string;
      tasksJson: string;
      metadataJson: string;
      createdAt: Date;
      updatedAt: Date;
    }>(prisma.homeworkAssignment, { orderBy: { dueAt: "asc" }, take: 50 }, "HomeworkAssignment"),
    findManySafely<{ courseId: string; studentId: string; status: string }>(
      prisma.prodCourseEnrollment,
      { take: 1000 },
      "ProdCourseEnrollment",
    ),
  ]);

  const courses = [
    ...academyCourses.map((course) => ({
      id: course.id,
      title: course.title,
      source: "academy_course",
      module: "IELTS",
      status: course.status,
      weeks: course.weeks,
      targetBand: null,
      teacherId: null,
      startsAt: null,
      endsAt: null,
      syllabus: parseArray(course.syllabusJson),
      metadata: parseObject(course.metadataJson),
      enrollmentCount: 0,
      createdAt: toIso(course.createdAt),
      updatedAt: toIso(course.updatedAt),
    })),
    ...productionCourses.map((course) => ({
      id: course.id,
      title: course.title,
      source: "production_course",
      module: course.module,
      status: course.status,
      weeks: null,
      targetBand: course.targetBand,
      teacherId: course.teacherId,
      startsAt: toIso(course.startsAt),
      endsAt: toIso(course.endsAt),
      syllabus: [],
      metadata: parseObject(course.metadataJson),
      enrollmentCount: enrollments.filter((enrollment) => enrollment.courseId === course.id).length,
      createdAt: toIso(course.createdAt),
      updatedAt: toIso(course.updatedAt),
    })),
  ];

  const summary = {
    source: "production_database",
    storageConfigured: academyCourses.length + productionCourses.length + cohorts.length + bookings.length + liveClasses.length + assignments.length > 0,
    totals: {
      courses: courses.length,
      cohorts: cohorts.length,
      bookings: bookings.length,
      liveClasses: liveClasses.length,
      assignments: assignments.length,
      enrollments: enrollments.length,
    },
    courses,
    cohorts: cohorts.map((cohort) => ({
      ...cohort,
      metadata: parseObject(cohort.metadataJson),
      createdAt: toIso(cohort.createdAt),
      updatedAt: toIso(cohort.updatedAt),
    })),
    bookings: bookings.map((booking) => ({
      ...booking,
      metadata: parseObject(booking.metadataJson),
      startsAt: toIso(booking.startsAt),
      endsAt: toIso(booking.endsAt),
      createdAt: toIso(booking.createdAt),
      updatedAt: toIso(booking.updatedAt),
    })),
    liveClasses: liveClasses.map((event) => ({
      ...event,
      resources: parseArray(event.resourcesJson),
      metadata: parseObject(event.metadataJson),
      startsAt: toIso(event.startsAt),
      createdAt: toIso(event.createdAt),
      updatedAt: toIso(event.updatedAt),
    })),
    assignments: assignments.map((assignment) => ({
      ...assignment,
      tasks: parseArray(assignment.tasksJson),
      metadata: parseObject(assignment.metadataJson),
      dueAt: toIso(assignment.dueAt),
      createdAt: toIso(assignment.createdAt),
      updatedAt: toIso(assignment.updatedAt),
    })),
    enrollments,
    message: "Academy operations are database-backed. Empty sections mean no records have been created or imported yet.",
  };

  return summary;
}

export async function getCurrentUserAcademyView() {
  const userId = getServerUserId();
  const role = getServerRole();
  const summary = await getAcademyOperationsSummary();
  const isAdmin = role === "admin" || role === "super_admin";

  const bookings = userId
    ? summary.bookings.filter((booking) => isAdmin || (role === "teacher" ? booking.teacherId === userId : booking.studentId === userId))
    : [];
  const assignments = userId
    ? summary.assignments.filter((assignment) => isAdmin || (role === "teacher" ? assignment.assignedById === userId : assignment.studentId === userId))
    : [];
  const liveClasses = userId ? summary.liveClasses : [];

  return {
    userId,
    role,
    bookings,
    assignments,
    liveClasses,
    summary,
  };
}
