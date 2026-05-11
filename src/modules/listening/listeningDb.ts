import { prisma } from "@/lib/prisma";
import { getListeningAudioRuntimeDashboard, getListeningQaDashboard } from "@/modules/listening/contentSystem";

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

async function countRawSafely(sql: string, requiredTables: string[]) {
  try {
    const tablesReady = await Promise.all(requiredTables.map((tableName) => tableExists(tableName)));
    if (tablesReady.some((exists) => !exists)) return 0;
    const rows = await prisma.$queryRawUnsafe<Array<{ count: bigint | number }>>(sql);
    return Number(rows[0]?.count ?? 0);
  } catch {
    return 0;
  }
}

function bytesToMb(sizeBytes: number | null) {
  if (!sizeBytes) return "Not recorded";
  return `${(sizeBytes / 1024 / 1024).toFixed(2)} MB`;
}

function formatDuration(seconds: number | null) {
  if (!seconds) return "Not recorded";
  const minutes = Math.floor(seconds / 60);
  const remaining = Math.round(seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${remaining}`;
}

export async function getListeningLabData() {
  const runtime = getListeningAudioRuntimeDashboard();
  const manifestQa = getListeningQaDashboard();

  const [
    persistedAudioTotal,
    persistedAudioMissingUrl,
    persistedAudioApproved,
    transcriptRecords,
    audioAssetsTotal,
    audioAssetsVerified,
    audioAssetsNeedsReview,
    audioAssetsRejected,
    listeningQuestionsTotal,
    listeningQuestionsPublished,
    listeningQuestionsMissingAudio,
    listeningQuestionsMissingAnswerKey,
    listeningQuestionsVerifiedAnswerKey,
  ] = await Promise.all([
    countSafely(prisma.prodListeningAudio, {}, "ProdListeningAudio"),
    countSafely(
      prisma.prodListeningAudio,
      { where: { OR: [{ audioUrl: null }, { audioUrl: "" }] } },
      "ProdListeningAudio",
    ),
    countSafely(
      prisma.prodListeningAudio,
      { where: { reviewStatus: { in: ["approved", "published"] } } },
      "ProdListeningAudio",
    ),
    countSafely(prisma.prodListeningTranscript, {}, "ProdListeningTranscript"),
    countSafely(prisma.audioAsset, {}, "AudioAsset"),
    countSafely(
      prisma.audioAsset,
      { where: { status: { in: ["VERIFIED", "APPROVED", "PUBLISHED"] } } },
      "AudioAsset",
    ),
    countSafely(prisma.audioAsset, { where: { status: "NEEDS_REVIEW" } }, "AudioAsset"),
    countSafely(prisma.audioAsset, { where: { status: "REJECTED" } }, "AudioAsset"),
    countSafely(
      prisma.prodQuestionBankItem,
      { where: { skill: { in: ["listening", "Listening"] } } },
      "ProdQuestionBankItem",
    ),
    countSafely(
      prisma.prodQuestionBankItem,
      { where: { skill: { in: ["listening", "Listening"] }, publishStatus: "published" } },
      "ProdQuestionBankItem",
    ),
    countSafely(
      prisma.prodQuestionBankItem,
      { where: { skill: { in: ["listening", "Listening"] }, OR: [{ audioId: null }, { audioId: "" }] } },
      "ProdQuestionBankItem",
    ),
    countRawSafely(
      "SELECT COUNT(*) AS count FROM ProdQuestionBankItem q LEFT JOIN ProdAnswerKey a ON a.questionId = q.id WHERE lower(q.skill) = 'listening' AND a.id IS NULL",
      ["ProdQuestionBankItem", "ProdAnswerKey"],
    ),
    countRawSafely(
      "SELECT COUNT(DISTINCT a.questionId) AS count FROM ProdAnswerKey a INNER JOIN ProdQuestionBankItem q ON q.id = a.questionId WHERE lower(q.skill) = 'listening' AND a.verificationStatus IN ('teacher_verified', 'admin_approved', 'published')",
      ["ProdQuestionBankItem", "ProdAnswerKey"],
    ),
  ]);

  const recentAssets = await findManySafely<{
    id: string;
    questionId: string | null;
    provider: string;
    providerVoice: string | null;
    accent: string | null;
    objectKey: string | null;
    cdnUrl: string | null;
    mimeType: string;
    durationSeconds: number | null;
    sizeBytes: number | null;
    checksum: string | null;
    status: string;
    version: number;
    verifiedAt: Date | null;
    createdAt: Date;
  }>(
    prisma.audioAsset,
    { orderBy: { createdAt: "desc" }, take: 10 },
    "AudioAsset",
  );

  return {
    source: "prod_listening_audio_audio_assets_and_manifest",
    runtime,
    manifestQa,
    metrics: {
      persistedAudioTotal,
      persistedAudioMissingUrl,
      persistedAudioApproved,
      transcriptRecords,
      audioAssetsTotal,
      audioAssetsVerified,
      audioAssetsNeedsReview,
      audioAssetsRejected,
      listeningQuestionsTotal,
      listeningQuestionsPublished,
      listeningQuestionsMissingAudio,
      listeningQuestionsMissingAnswerKey,
      listeningQuestionsVerifiedAnswerKey,
      manifestRenderedFiles: runtime.audioFileCount,
      manifestEntries: runtime.manifestEntryCount,
    },
    publishGate: [
      {
        label: "Audio asset",
        passed: audioAssetsVerified > 0 || persistedAudioApproved > 0,
        detail: `${audioAssetsVerified + persistedAudioApproved} verified or approved audio records.`,
      },
      {
        label: "Transcript",
        passed: transcriptRecords > 0 || runtime.manifestEntryCount > 0,
        detail: `${transcriptRecords} persisted transcript records and ${runtime.manifestEntryCount} manifest transcripts.`,
      },
      {
        label: "Answer key",
        passed: listeningQuestionsVerifiedAnswerKey > 0,
        detail: `${listeningQuestionsVerifiedAnswerKey} Listening questions have verified answer keys.`,
      },
      {
        label: "Student visibility",
        passed: listeningQuestionsPublished > 0,
        detail: `${listeningQuestionsPublished} Listening questions are published from the production question table.`,
      },
    ],
    recentAssets: recentAssets.map((asset) => ({
      ...asset,
      createdAt: asset.createdAt.toISOString(),
      verifiedAt: asset.verifiedAt ? asset.verifiedAt.toISOString() : null,
      sizeLabel: bytesToMb(asset.sizeBytes),
      durationLabel: formatDuration(asset.durationSeconds),
    })),
  };
}
