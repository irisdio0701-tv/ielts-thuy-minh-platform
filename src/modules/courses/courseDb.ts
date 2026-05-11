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

function toIso(value: Date | string | null | undefined) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : value;
}

export async function getAdminCourses() {
  const courses = await findManySafely<{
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
  }>(prisma.prodCourse, { orderBy: { updatedAt: "desc" }, take: 100 }, "ProdCourse");
  const courseIds = courses.map((course) => course.id);
  const enrollments = courseIds.length
    ? await findManySafely<{ courseId: string; studentId: string; status: string }>(
        prisma.prodCourseEnrollment,
        { where: { courseId: { in: courseIds } }, take: 1000 },
        "ProdCourseEnrollment",
      )
    : [];

  return courses.map((course) => ({
    ...course,
    metadata: parseObject(course.metadataJson),
    createdAt: toIso(course.createdAt),
    updatedAt: toIso(course.updatedAt),
    startsAt: toIso(course.startsAt),
    endsAt: toIso(course.endsAt),
    enrollmentCount: enrollments.filter((enrollment) => enrollment.courseId === course.id).length,
  }));
}
