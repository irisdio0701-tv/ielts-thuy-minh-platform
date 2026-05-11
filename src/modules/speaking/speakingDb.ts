import { prisma } from "@/lib/prisma";
import { getPronunciationEngineStatus, getSpeakingPartTiming } from "@/modules/speaking/speakingAssessment";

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
  return clean.reduce((sum, value) => sum + value, 0) / clean.length;
}

export async function getSpeakingLabData() {
  const pronunciation = getPronunciationEngineStatus();
  const [questionTotal, questionPublished, questionPending, submissionsTotal, submissionsPending, teacherReviewsPending, browserRecordings, missingRecordingUploads] = await Promise.all([
    countSafely(prisma.prodSpeakingQuestion, {}, "ProdSpeakingQuestion"),
    countSafely(prisma.prodSpeakingQuestion, { where: { reviewStatus: { in: ["approved", "published"] } } }, "ProdSpeakingQuestion"),
    countSafely(prisma.prodSpeakingQuestion, { where: { reviewStatus: { notIn: ["approved", "published", "rejected", "archived"] } } }, "ProdSpeakingQuestion"),
    countSafely(prisma.prodSpeakingSubmission, {}, "ProdSpeakingSubmission"),
    countSafely(prisma.prodSpeakingSubmission, { where: { reviewStatus: { in: ["pending_ai", "needs_review", "teacher_review_pending"] } } }, "ProdSpeakingSubmission"),
    countSafely(prisma.speakingTeacherReview, { where: { reviewStatus: { contains: "pending" } } }, "SpeakingTeacherReview"),
    countSafely(prisma.speakingRecording, {}, "SpeakingRecording"),
    countSafely(prisma.speakingRecording, { where: { OR: [{ audioPath: null }, { audioPath: "" }] } }, "SpeakingRecording"),
  ]);

  const recentSubmissions = await findManySafely<{
    id: string;
    questionId: string;
    duration: number;
    transcript: string | null;
    estimatedBand: number | null;
    fluencyScore: number | null;
    lexicalScore: number | null;
    grammarScore: number | null;
    pronunciationScore: number | null;
    scoredBy: string;
    reviewStatus: string;
    createdAt: Date;
  }>(
    prisma.prodSpeakingSubmission,
    { orderBy: { createdAt: "desc" }, take: 8 },
    "ProdSpeakingSubmission",
  );

  return {
    source: "prod_speaking_questions_submissions_reviews",
    pronunciation,
    timings: (["part1", "part2", "part3"] as const).map((part) => ({ part, ...getSpeakingPartTiming(part) })),
    metrics: {
      questionTotal,
      questionPublished,
      questionPending,
      submissionsTotal,
      submissionsPending,
      teacherReviewsPending,
      browserRecordings,
      missingRecordingUploads,
      averageEstimatedBand: average(recentSubmissions.map((submission) => submission.estimatedBand)),
    },
    readiness: [
      {
        label: "Recorder",
        status: "available",
        detail: "Browser recording UI is available. Production storage must be configured before private recordings can be retained safely.",
      },
      {
        label: "Question bank",
        status: questionPublished > 0 ? "ready" : "needs_content",
        detail: `${questionPublished} Speaking prompts are approved or published.`,
      },
      {
        label: "Pronunciation scoring",
        status: pronunciation.connected ? "connected" : "not_connected",
        detail: pronunciation.feedback_mode,
      },
      {
        label: "Teacher review",
        status: teacherReviewsPending > 0 ? "active_queue" : "empty_queue",
        detail: `${teacherReviewsPending} teacher review records are pending.`,
      },
    ],
    recentSubmissions: recentSubmissions.map((submission) => ({
      ...submission,
      createdAt: submission.createdAt.toISOString(),
      transcriptStatus: submission.transcript && submission.transcript.trim() ? "Transcript stored" : "Transcript missing",
    })),
  };
}
