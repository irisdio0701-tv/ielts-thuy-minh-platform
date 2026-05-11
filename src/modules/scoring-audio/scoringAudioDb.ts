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

function parseList(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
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

export const scoringResultSchema = {
  submission_id: "string",
  skill: "reading | listening | writing | speaking",
  raw_score: "number | null",
  estimated_band: "number | null",
  criteria_scores: "object | null",
  confidence_level: "low | medium | high",
  engine_name: "string",
  engine_version: "string",
  rubric_version: "string",
  prompt_version: "string | null",
  explanation: "object",
  evidence: "object | null",
  teacher_review_required: "boolean",
  audit_status: "created | reviewed | overridden | finalised",
};

export const audioItemAnswerKeySchema = {
  audio_id: "string",
  question_id: "string",
  skill: "listening | speaking | vocabulary | reading | writing",
  audio_type: "section | question | answer | explanation | vocab_pronunciation | speaking_prompt | model_answer",
  file_path: "string",
  storage_visibility: "public | private | signed",
  voice_profile: "string",
  accent: "australian | british | american | global | learner_mode",
  speed: "slow | normal | exam | fast",
  transcript: "string",
  timestamp_map: "array<{ start, end, text, type }>",
  correct_answer: "string",
  acceptable_answers: "string[]",
  answer_explanation: "string",
  pronunciation_focus: "string | null",
  qa_status: "synthetic_draft | needs_review | approved | published | rejected",
  version: "number",
};

export async function getPersistedScoringResultAuditRecords(take = 50) {
  const rows = await findManySafely<{
    submissionId: string;
    skill: string;
    rawScore: number | null;
    estimatedBand: number | null;
    criteriaScoresJson: string | null;
    confidenceLevel: string;
    engineName: string;
    engineVersion: string;
    rubricVersion: string;
    promptVersion: string | null;
    explanationJson: string;
    evidenceJson: string | null;
    teacherReviewRequired: boolean;
    auditStatus: string;
    updatedAt: Date;
  }>(
    prisma.scoringResultAuditRecord,
    { orderBy: { updatedAt: "desc" }, take },
    "ScoringResultAuditRecord",
  );
  return rows.map((row) => ({
    submission_id: row.submissionId,
    skill: row.skill,
    raw_score: row.rawScore,
    estimated_band: row.estimatedBand,
    criteria_scores: parseObject(row.criteriaScoresJson),
    confidence_level: row.confidenceLevel,
    engine_name: row.engineName,
    engine_version: row.engineVersion,
    rubric_version: row.rubricVersion,
    prompt_version: row.promptVersion,
    explanation: parseObject(row.explanationJson),
    evidence: parseObject(row.evidenceJson),
    teacher_review_required: row.teacherReviewRequired,
    audit_status: row.auditStatus,
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export async function getPersistedAudioAnswerKeyRecords(take = 50) {
  const rows = await findManySafely<{
    id: string;
    audioId: string;
    questionId: string;
    skill: string;
    audioType: string;
    filePath: string;
    storageVisibility: string;
    voiceProfile: string;
    accent: string;
    speed: string;
    transcript: string;
    correctAnswer: string;
    acceptableAnswersJson: string;
    answerExplanation: string;
    pronunciationFocus: string | null;
    qaStatus: string;
    version: number;
    updatedAt: Date;
  }>(
    prisma.audioAnswerKeyItem,
    { orderBy: { updatedAt: "desc" }, take },
    "AudioAnswerKeyItem",
  );

  const timestamps = await findManySafely<{
    audioAnswerKeyId: string;
    startSeconds: number;
    endSeconds: number;
    text: string;
    mapType: string;
    confidence: number | null;
  }>(
    prisma.audioTimestampMapEntry,
    { where: { audioAnswerKeyId: { in: rows.map((row) => row.id) } }, orderBy: { startSeconds: "asc" } },
    "AudioTimestampMapEntry",
  );

  return rows.map((row) => ({
    audio_id: row.audioId,
    question_id: row.questionId,
    skill: row.skill,
    audio_type: row.audioType,
    file_path: row.filePath,
    storage_visibility: row.storageVisibility,
    voice_profile: row.voiceProfile,
    accent: row.accent,
    speed: row.speed,
    transcript: row.transcript,
    timestamp_map: timestamps.filter((timestamp) => timestamp.audioAnswerKeyId === row.id).map((timestamp) => ({
      start: timestamp.startSeconds,
      end: timestamp.endSeconds,
      text: timestamp.text,
      type: timestamp.mapType,
      confidence: timestamp.confidence,
    })),
    correct_answer: row.correctAnswer,
    acceptable_answers: parseList(row.acceptableAnswersJson),
    answer_explanation: row.answerExplanation,
    pronunciation_focus: row.pronunciationFocus,
    qa_status: row.qaStatus,
    version: row.version,
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export async function getPersistedAudioQaRuns(take = 20) {
  const rows = await findManySafely<{
    runKey: string;
    status: string;
    reviewerId: string | null;
    issueCount: number;
    startedAt: Date;
    completedAt: Date | null;
    metadataJson: string;
  }>(
    prisma.audioQaRun,
    { orderBy: { startedAt: "desc" }, take },
    "AudioQaRun",
  );
  return rows.map((row) => ({
    run_key: row.runKey,
    status: row.status,
    reviewer_id: row.reviewerId,
    issue_count: row.issueCount,
    started_at: row.startedAt.toISOString(),
    completed_at: row.completedAt?.toISOString() ?? null,
    metadata: parseObject(row.metadataJson),
  }));
}

export async function getPersistedScoringAudioSummary() {
  const [scoringRecords, audioAnswerKeys, qaRuns] = await Promise.all([
    getPersistedScoringResultAuditRecords(100),
    getPersistedAudioAnswerKeyRecords(100),
    getPersistedAudioQaRuns(20),
  ]);
  const approvedAudio = audioAnswerKeys.filter((item) => item.qa_status === "approved" || item.qa_status === "published").length;
  const reviewedScoring = scoringRecords.filter((item) => item.audit_status === "reviewed" || item.audit_status === "finalised").length;
  return {
    totalRecords: scoringRecords.length + audioAnswerKeys.length,
    scoringRecords,
    audioAnswerKeys,
    qaRuns,
    reviewedScoring,
    approvedAudio,
    pendingAudio: audioAnswerKeys.filter((item) => item.qa_status !== "approved" && item.qa_status !== "published").length,
    pendingScoring: scoringRecords.filter((item) => item.audit_status !== "reviewed" && item.audit_status !== "finalised").length,
    source: "production_scoring_audio_store",
    empty_state: scoringRecords.length === 0 && audioAnswerKeys.length === 0 ? "No persisted scoring/audio governance records are available yet." : null,
  };
}
