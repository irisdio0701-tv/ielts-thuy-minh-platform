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

async function countSafely(delegate: any, args: unknown, tableName: string) {
  try {
    if (!(await tableExists(tableName))) return 0;
    return await delegate.count(args as never);
  } catch {
    return 0;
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

function average(values: Array<number | null>) {
  const clean = values.filter((value): value is number => typeof value === "number");
  if (!clean.length) return null;
  return Math.round((clean.reduce((sum, value) => sum + value, 0) / clean.length) * 10) / 10;
}

export async function getWritingStudioData() {
  const [taskTotal, taskPublished, taskPending, submissionTotal, teacherReviewPending, shortResponses] = await Promise.all([
    countSafely(prisma.prodWritingTask, {}, "ProdWritingTask"),
    countSafely(prisma.prodWritingTask, { where: { reviewStatus: { in: ["approved", "published"] } } }, "ProdWritingTask"),
    countSafely(prisma.prodWritingTask, { where: { reviewStatus: { notIn: ["approved", "published", "rejected", "archived"] } } }, "ProdWritingTask"),
    countSafely(prisma.prodWritingSubmission, {}, "ProdWritingSubmission"),
    countSafely(prisma.writingTeacherReview, { where: { reviewStatus: { contains: "pending" } } }, "WritingTeacherReview"),
    countSafely(prisma.prodWritingSubmission, { where: { wordCount: { lt: 150 } } }, "ProdWritingSubmission"),
  ]);

  const recentSubmissions = await findManySafely<{
    id: string;
    taskId: string;
    wordCount: number;
    taskScore: number | null;
    coherenceCohesionScore: number | null;
    lexicalResourceScore: number | null;
    grammarScore: number | null;
    estimatedBand: number | null;
    scoredBy: string;
    teacherReviewStatus: string;
    submittedAt: Date;
  }>(
    prisma.prodWritingSubmission,
    { orderBy: { submittedAt: "desc" }, take: 10 },
    "ProdWritingSubmission",
  );

  return {
    source: "prod_writing_tasks_submissions_teacher_reviews",
    metrics: {
      taskTotal,
      taskPublished,
      taskPending,
      submissionTotal,
      teacherReviewPending,
      shortResponses,
      averageBand: average(recentSubmissions.map((submission) => submission.estimatedBand)),
      averageGrammar: average(recentSubmissions.map((submission) => submission.grammarScore)),
      averageLexical: average(recentSubmissions.map((submission) => submission.lexicalResourceScore)),
    },
    readiness: [
      {
        label: "Task bank",
        passed: taskPublished > 0,
        detail: `${taskPublished} Writing tasks are approved or published.`,
      },
      {
        label: "Submission flow",
        passed: submissionTotal > 0,
        detail: `${submissionTotal} Writing submissions are persisted.`,
      },
      {
        label: "Teacher review",
        passed: teacherReviewPending > 0,
        detail: `${teacherReviewPending} teacher review records are pending.`,
      },
      {
        label: "Length validation",
        passed: shortResponses === 0,
        detail: `${shortResponses} stored responses are below 150 words and need review context.`,
      },
    ],
    recentSubmissions: recentSubmissions.map((submission) => ({
      ...submission,
      submittedAt: submission.submittedAt.toISOString(),
    })),
  };
}
