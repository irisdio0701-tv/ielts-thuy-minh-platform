import { prisma } from "@/lib/prisma";

const tableCache = new Map<string, boolean>();

async function tableExists(tableName: string) {
  if (tableCache.has(tableName)) return tableCache.get(tableName) as boolean;
  try {
    const rows = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
      "SELECT name FROM sqlite_master WHERE type='table' AND name=?",
      tableName,
    );
    const exists = rows.length > 0;
    tableCache.set(tableName, exists);
    return exists;
  } catch {
    tableCache.set(tableName, true);
    return true;
  }
}

function parseStringList(value: string | null | undefined) {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean);
  } catch {
    // Skill focus is often stored as a comma-separated string in imported records.
  }
  return value.split(",").map((item) => item.trim()).filter(Boolean);
}

function parseContentBlock(value: string) {
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : { text: value };
  } catch {
    return { text: value };
  }
}

export async function getPublishedBooks(take = 24) {
  if (!(await tableExists("Book"))) return [];
  try {
    return await prisma.book.findMany({
      where: { publicationStatus: "published" },
      orderBy: { updatedAt: "desc" },
      take,
      select: {
        id: true,
        title: true,
        subtitle: true,
        description: true,
        skillFocus: true,
        targetBandMin: true,
        targetBandMax: true,
        level: true,
      },
    });
  } catch {
    return [];
  }
}

export async function getPublishedBook(bookId: string) {
  if (!(await tableExists("Book"))) return null;
  try {
    return await prisma.book.findFirst({
      where: { id: bookId, publicationStatus: "published" },
      select: {
        id: true,
        title: true,
        subtitle: true,
        description: true,
        skillFocus: true,
        targetBandMin: true,
        targetBandMax: true,
        level: true,
      },
    });
  } catch {
    return null;
  }
}

export async function getPublishedLessons(input?: { bookId?: string; chapterId?: string; take?: number }) {
  if (!(await tableExists("Lesson"))) return [];
  try {
    return await prisma.lesson.findMany({
      where: {
        publicationStatus: "published",
        ...(input?.bookId ? { bookId: input.bookId } : {}),
        ...(input?.chapterId ? { chapterId: input.chapterId } : {}),
      },
      orderBy: { updatedAt: "desc" },
      take: input?.take ?? 24,
      select: {
        id: true,
        title: true,
        lessonType: true,
        skillFocus: true,
        weaknessTagsJson: true,
        estimatedMinutes: true,
        difficultyLevel: true,
      },
    });
  } catch {
    return [];
  }
}

export async function getPublishedLesson(lessonId: string) {
  if (!(await tableExists("Lesson"))) return null;
  try {
    const lesson = await prisma.lesson.findFirst({
      where: { id: lessonId, publicationStatus: "published" },
      select: {
        id: true,
        title: true,
        lessonType: true,
        skillFocus: true,
        weaknessTagsJson: true,
        estimatedMinutes: true,
        difficultyLevel: true,
      },
    });
    if (!lesson) return null;

    const blocks = (await tableExists("LessonContentBlock"))
      ? await prisma.lessonContentBlock.findMany({
          where: { lessonId },
          orderBy: { blockOrder: "asc" },
          select: { id: true, blockType: true, contentJson: true },
        }).catch(() => [])
      : [];

    return { ...lesson, blocks: blocks.map((block) => ({ ...block, content: parseContentBlock(block.contentJson) })) };
  } catch {
    return null;
  }
}

export async function getBookChapter(chapterId: string) {
  if (!(await tableExists("BookChapter"))) return null;
  try {
    return await prisma.bookChapter.findFirst({
      where: { id: chapterId, publicationStatus: "published" },
      select: {
        id: true,
        title: true,
        skill: true,
        topic: true,
        estimatedReadingTime: true,
        content: true,
      },
    });
  } catch {
    return null;
  }
}

export function formatSkillFocus(value: string | null | undefined) {
  const list = parseStringList(value);
  return list.length ? list.join(", ") : "IELTS";
}

export function formatTargetBand(min?: number | null, max?: number | null) {
  if (min && max) return `Band ${min}-${max}`;
  if (min) return `Band ${min}+`;
  if (max) return `Up to Band ${max}`;
  return "All bands";
}

export function getWeaknessTags(value: string | null | undefined) {
  return parseStringList(value);
}
