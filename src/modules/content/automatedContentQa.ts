import type { ContentItem } from "@/modules/shared/types";
import type { IELTSQuestion, QuestionSkill } from "@/modules/question-bank/ieltsQuestionBank";

export const CONTENT_PUBLISH_MODES = ["strict_human_review", "auto_qa_batch_approval", "trusted_auto_publish"] as const;
export type ContentPublishMode = typeof CONTENT_PUBLISH_MODES[number];

export const DEFAULT_CONTENT_PUBLISH_MODE: ContentPublishMode = "auto_qa_batch_approval";
export const TRUSTED_AUTO_PUBLISH_WARNING =
  "Warning: Trusted Auto-Publish can make content visible to students without manual human review. Only enable this if your sources, answer keys, and QA pipeline are fully verified.";

export type AutoQaWorkflowStatus =
  | "draft"
  | "auto_qa_pending"
  | "auto_qa_passed"
  | "auto_qa_failed"
  | "blocked_fake_or_placeholder"
  | "blocked_missing_source"
  | "blocked_missing_answer"
  | "blocked_missing_evidence"
  | "blocked_invalid_structure"
  | "blocked_copyright_risk"
  | "needs_teacher_review"
  | "needs_admin_review"
  | "ready_for_publish"
  | "published"
  | "archived";

export type RiskLevel = "low" | "medium" | "high";
export type AutoQaCheckStatus = "pass" | "warning" | "fail";

export type AutoQaCheck = {
  id: string;
  label: string;
  status: AutoQaCheckStatus;
  penalty: number;
  detail: string;
};

export type AutoQaNormalizedItem = {
  id: string;
  skill: QuestionSkill | "pte" | "unknown";
  title: string;
  taskType: string;
  status: string;
  questionText: string;
  answer: string;
  acceptedAnswers: string[];
  explanation: string;
  evidence: string;
  sourceStatus: string;
  sourceAssetId: string;
  sourceTrace: string;
  passage: string;
  transcript: string;
  audioUrl: string;
  timestampEvidence: string;
  visualData: string;
  rubric: string;
  modelAnswer: string;
  wordLimitInstruction: string;
  similarityScore: number;
  copyrightRiskScore: number;
  rawText: string;
};

export type AutoQaResult = {
  id: string;
  skill: AutoQaNormalizedItem["skill"];
  taskType: string;
  autoQaStatus: "passed" | "failed";
  workflowStatus: AutoQaWorkflowStatus;
  riskScore: number;
  riskLevel: RiskLevel;
  sourceStatus: string;
  humanReviewRequired: boolean;
  autoPublishEligible: boolean;
  publishBlocked: boolean;
  publishBlockReasons: string[];
  checks: AutoQaCheck[];
  approvedByAutoQaAt?: string;
};

const validSourceStatuses = new Set(["user_owned", "licensed", "teacher_created", "verified_internal"]);
const validReadingTypes = /true_false_not_given|yes_no_not_given|matching_headings|matching_information|matching_features|matching_sentence_endings|sentence_completion|summary_completion|note_completion|table_completion|flow_chart_completion|diagram_label_completion|short_answer|multiple_choice|reading/i;
const validListeningTypes = /form_completion|note_completion|table_completion|flow_chart_completion|sentence_completion|summary_completion|map|plan|diagram|matching|multiple_choice|short_answer|listening/i;
const validWritingTypes = /academic_writing_task_1|academic_writing_task_2|task_1|task_2|line_graph|bar_chart|pie_chart|table|mixed_chart|process|map|diagram|flow_chart|essay|agree|discussion|advantage|problem|cause|two_part|opinion/i;
const validSpeakingTypes = /part_1|part_2|part_3|cue_card|interview|discussion|speaking/i;
const validPteTypes = /pte|read_aloud|repeat_sentence|describe_image|retell_lecture|summarize_spoken_text|write_from_dictation|read_and_write_fill/i;
const fakePattern = /placeholder|lorem ipsum|coming soon|\bdemo\b|sample only|\bfake\b|test question here|insert answer|insert chart|untitled|TODO|dummy|no answer required/i;
const copyrightPattern = /official\s+ielts\s+question|real\s+ielts\s+exam\s+question|cambridge\s+official\s+question|cambridge\s+ielts|idp\s+official\s+question|british\s+council\s+official|past\s+paper|taken\s+from\s+ielts\.org|source:\s*cambridge/i;

function asText(value: unknown): string {
  if (typeof value === "string") return value;
  if (value == null) return "";
  if (Array.isArray(value)) return value.map(asText).filter(Boolean).join(" ");
  if (typeof value === "object") {
    try { return JSON.stringify(value); } catch { return ""; }
  }
  return String(value);
}

function asArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(asText).map((item) => item.trim()).filter(Boolean);
  const text = asText(value).trim();
  return text ? [text] : [];
}

function wordCount(value: unknown) {
  return asText(value).trim().split(/\s+/u).filter(Boolean).length;
}

function inferSourceStatus(input: { sourceStatus?: unknown; sourceType?: unknown; sourcePack?: unknown; blueprint?: unknown }) {
  const explicit = asText(input.sourceStatus || input.sourceType).trim().toLowerCase();
  if (validSourceStatuses.has(explicit)) return explicit;
  const trace = [input.sourcePack, input.blueprint].map(asText).join(" ");
  if (/teacher_created|teacher-created|teacher created/i.test(trace)) return "teacher_created";
  if (/licensed|user_owned|user owned/i.test(trace)) return explicit || "licensed";
  if (/ielts_academic_listening_pack_v1|ielts-academic-listening-pack-v1/i.test(trace)) return "verified_internal";
  if (/codex_original|codex-original|platform-authored|original platform-authored|Original IELTS-style/i.test(trace)) return "verified_internal";
  return explicit || "unknown";
}

function getPayloadText(payload: Record<string, unknown>, fields: string[]) {
  for (const field of fields) {
    const value = asText(payload[field]).trim();
    if (value) return value;
  }
  return "";
}

function getPayloadArray(payload: Record<string, unknown>, fields: string[]) {
  for (const field of fields) {
    const values = asArray(payload[field]);
    if (values.length) return values;
  }
  return [];
}

export function normalizeContentItemForAutoQa(item: ContentItem): AutoQaNormalizedItem {
  const payload = item.payload || {};
  const rawText = [item.id, item.skill, item.contentType, item.title, item.topic, item.questionType, JSON.stringify(payload)].join("\n");
  return {
    id: item.id,
    skill: item.skill === "vocab" ? "unknown" : item.skill,
    title: item.title,
    taskType: item.questionType || getPayloadText(payload, ["questionType", "taskType", "type", "typeLabel"]),
    status: item.publicationStatus,
    questionText: getPayloadText(payload, ["questionText", "prompt", "question", "title"]),
    answer: getPayloadText(payload, ["correctAnswer", "answer", "finalAnswer"]),
    acceptedAnswers: getPayloadArray(payload, ["acceptableAnswers", "acceptedAnswers", "alternatives"]),
    explanation: getPayloadText(payload, ["explanation", "rationale", "feedback", "examinerNotes"]),
    evidence: getPayloadText(payload, ["evidence", "evidenceLocation", "paragraphReference", "evidenceJson"]),
    sourceStatus: inferSourceStatus({ sourceStatus: payload.sourceStatus, sourceType: payload.sourceType, sourcePack: payload.sourcePack, blueprint: payload.blueprint }),
    sourceAssetId: getPayloadText(payload, ["sourceAssetId", "source_asset_id", "assetId"]),
    sourceTrace: getPayloadText(payload, ["sourcePack", "sourceTrace", "blueprint"]),
    passage: getPayloadText(payload, ["passage", "passageText", "readingPassage"]),
    transcript: getPayloadText(payload, ["transcript", "audioScript", "script"]),
    audioUrl: getPayloadText(payload, ["audioUrl", "audioPath", "cdnUrl"]),
    timestampEvidence: getPayloadText(payload, ["timestampEvidence", "timestampStart", "timestampEnd", "timestamps"]),
    visualData: getPayloadText(payload, ["visualData", "dataJson", "chartData", "imageUrl", "visualUrl"]),
    rubric: getPayloadText(payload, ["rubric", "rubricJson", "scoringCriteria"]),
    modelAnswer: getPayloadText(payload, ["modelAnswer", "sampleAnswer", "answer", "sampleAnswerJson"]),
    wordLimitInstruction: getPayloadText(payload, ["wordLimitInstruction", "instruction", "prompt", "questionText"]),
    similarityScore: Number(payload.similarityScore ?? 0),
    copyrightRiskScore: Number(payload.copyrightRiskScore ?? 0),
    rawText,
  };
}

export function normalizeQuestionForAutoQa(item: IELTSQuestion): AutoQaNormalizedItem {
  const rawText = [item.id, item.skill, item.type, item.typeLabel, item.question, item.answer, item.explanation, item.blueprint, item.rubric, item.sourcePack].map(asText).join("\n");
  return {
    id: item.id,
    skill: item.skill,
    title: item.passageTitle || item.topic || item.id,
    taskType: item.type || item.typeLabel,
    status: item.status,
    questionText: item.question,
    answer: item.answer,
    acceptedAnswers: asArray(item.alternatives),
    explanation: item.explanation,
    evidence: [item.blueprint, asText((item as unknown as { evidence?: unknown }).evidence), asText((item as unknown as { evidenceParagraph?: unknown }).evidenceParagraph)].filter(Boolean).join(" "),
    sourceStatus: inferSourceStatus({ sourceStatus: (item as unknown as { sourceStatus?: unknown }).sourceStatus, sourcePack: item.sourcePack, blueprint: item.blueprint }),
    sourceAssetId: asText((item as unknown as { sourceAssetId?: unknown }).sourceAssetId),
    sourceTrace: item.sourcePack || item.blueprint,
    passage: item.passage || "",
    transcript: item.audioScript || "",
    audioUrl: item.audioPath || "",
    timestampEvidence: asText((item as unknown as { timestampEvidence?: unknown }).timestampEvidence),
    visualData: [asText((item as unknown as { visualData?: unknown }).visualData), asText((item as unknown as { chartData?: unknown }).chartData), asText((item as unknown as { visualUrl?: unknown }).visualUrl)].filter(Boolean).join(" "),
    rubric: item.rubric,
    modelAnswer: item.answer,
    wordLimitInstruction: [item.question, item.blueprint].join("\n"),
    similarityScore: Number((item as unknown as { similarityScore?: unknown }).similarityScore ?? 0),
    copyrightRiskScore: Number((item as unknown as { copyrightRiskScore?: unknown }).copyrightRiskScore ?? 0),
    rawText,
  };
}

function makeCheck(id: string, label: string, ok: boolean, penalty: number, detail: string, warning = false): AutoQaCheck {
  return { id, label, status: ok ? "pass" : warning ? "warning" : "fail", penalty: ok ? 0 : penalty, detail };
}

function hasValidStructure(item: AutoQaNormalizedItem) {
  const haystack = `${item.skill} ${item.taskType} ${item.questionText}`;
  if (item.skill === "reading") return validReadingTypes.test(haystack);
  if (item.skill === "listening") return validListeningTypes.test(haystack);
  if (item.skill === "writing") return validWritingTypes.test(haystack);
  if (item.skill === "speaking") return validSpeakingTypes.test(haystack);
  if (item.skill === "pte") return validPteTypes.test(haystack);
  return false;
}

function needsObjectiveAnswer(item: AutoQaNormalizedItem) {
  return item.skill === "reading" || item.skill === "listening" || item.skill === "pte";
}

function needsEvidence(item: AutoQaNormalizedItem) {
  return item.skill === "reading" || item.skill === "listening";
}

function isWritingTask1(item: AutoQaNormalizedItem) {
  return item.skill === "writing" && /task\s*1|task_1|line_graph|bar_chart|pie_chart|table|mixed_chart|process|map|diagram|flow_chart/i.test(`${item.taskType} ${item.questionText}`);
}

function hasWritingTask1Visual(item: AutoQaNormalizedItem) {
  if (!isWritingTask1(item)) return true;
  if (item.visualData.trim().length > 10) return true;
  return false;
}

function hasValidWordLimit(item: AutoQaNormalizedItem): boolean {
  if (item.skill !== "reading" && item.skill !== "listening") {
    return true;
  }

  const taskType = item.taskType ?? "";
  const instruction = item.wordLimitInstruction ?? "";
  const isMatchingTaskWithoutCompletionWordLimit =
    /matching_headings|matching_information|matching_features|matching_sentence_endings/i.test(taskType);

  if (isMatchingTaskWithoutCompletionWordLimit) {
    return Boolean(instruction.trim()) && /choose|match|letter|heading|ending|feature|paragraph/i.test(instruction);
  }

  const needsWordLimitInstruction =
    /completion|short_answer|form|note|table|summary|sentence|diagram|map|plan/i.test(taskType);

  return (
    !needsWordLimitInstruction ||
    /NO MORE THAN|ONE WORD|TWO WORDS|THREE WORDS|NUMBER|letter/i.test(instruction)
  );
}

function firstBlockingStatus(checks: AutoQaCheck[]): AutoQaWorkflowStatus {
  const failedIds = new Set(checks.filter((check) => check.status === "fail").map((check) => check.id));
  if (failedIds.has("fake_content")) return "blocked_fake_or_placeholder";
  if (failedIds.has("copyright_risk")) return "blocked_copyright_risk";
  if (failedIds.has("source_exists") || failedIds.has("source_status")) return "blocked_missing_source";
  if (failedIds.has("answer_key")) return "blocked_missing_answer";
  if (failedIds.has("evidence") || failedIds.has("timestamp_evidence")) return "blocked_missing_evidence";
  if (failedIds.has("structure") || failedIds.has("word_limit") || failedIds.has("writing_task1_visual")) return "blocked_invalid_structure";
  return "auto_qa_failed";
}

export function evaluateAutomatedQa(item: AutoQaNormalizedItem): AutoQaResult {
  const raw = item.rawText;
  const allowsShortListeningPrompt =
    item.skill === "listening"
    && Boolean(item.answer || item.acceptedAnswers.length)
    && wordCount(item.explanation) >= 6
    && wordCount(item.transcript) >= 40
    && hasValidStructure(item);
  const checks: AutoQaCheck[] = [
    makeCheck("source_exists", "Source exists", Boolean(item.sourceTrace || item.sourceAssetId || item.sourceStatus !== "unknown"), 45, "Content must have a source trace or asset reference."),
    makeCheck("source_status", "Source ownership/status valid", validSourceStatuses.has(item.sourceStatus), 35, "Allowed source statuses: user_owned, licensed, teacher_created, verified_internal."),
    makeCheck("question_text", "Question/prompt exists", item.questionText.trim().length >= 20 || allowsShortListeningPrompt, 40, "Question text or prompt cannot be empty or extremely short."),
    makeCheck("fake_content", "Fake/placeholder detection clean", !fakePattern.test(raw), 90, "Placeholder, demo, fake, TODO, or insert-text patterns are blocked."),
    makeCheck("answer_key", "Answer key or assessed response basis exists", !needsObjectiveAnswer(item) || Boolean(item.answer || item.acceptedAnswers.length), 65, "Objective questions require answer keys; Writing/Speaking require rubric/model guidance instead."),
    makeCheck("explanation", "Explanation exists where required", !(item.skill === "reading" || item.skill === "listening") || wordCount(item.explanation) >= 6, 20, "Reading/Listening need useful explanations."),
    makeCheck("evidence", "Evidence exists where required", !needsEvidence(item) || Boolean(item.evidence.trim()), 65, "Reading/Listening need passage or transcript evidence."),
    makeCheck("timestamp_evidence", "Timestamp evidence exists for Listening", item.skill !== "listening" || Boolean(item.timestampEvidence || /timestamp|at\s+\d|speaker|recording|transcript/i.test(item.evidence)), 65, "Listening needs timestamp or transcript evidence."),
    makeCheck("writing_task1_visual", "Writing Task 1 visual/data exists", hasWritingTask1Visual(item), 65, "Academic Writing Task 1 needs chart/table/map/process/diagram data or a clear visual asset."),
    makeCheck("rubric", "Writing/Speaking rubric exists", !(item.skill === "writing" || item.skill === "speaking") || /Task|Response|Achievement|Coherence|Lexical|Grammar|Grammatical|Fluency|Pronunciation/i.test(item.rubric), 65, "Writing/Speaking need IELTS criteria rubrics."),
    makeCheck("structure", "IELTS/PTE structure valid", hasValidStructure(item), 65, "Task type must match a valid IELTS/PTE structure."),
    makeCheck("word_limit", "Word-limit/timing instruction valid", hasValidWordLimit(item), 18, "Completion questions and Writing tasks need valid word-limit instructions."),
    makeCheck("duplicate_risk", "Duplicate/similarity risk acceptable", item.similarityScore <= 0.82, 30, "High similarity requires human review."),
    makeCheck("copyright_risk", "Copyright risk low", item.copyrightRiskScore <= 20 && !copyrightPattern.test(raw), 90, "Official/past-paper copyright claims are blocked without verified license."),
    makeCheck("not_random_ai", "Not unsupported random AI content", !/generated without source|random ai|openai was unavailable|quota/i.test(raw), 40, "Generated content needs a source trace and QA metadata."),
  ];

  const riskScore = Math.min(100, checks.reduce((sum, check) => sum + check.penalty, 0));
  const riskLevel: RiskLevel = riskScore <= 20 ? "low" : riskScore <= 60 ? "medium" : "high";
  const publishBlockReasons = checks.filter((check) => check.status === "fail").map((check) => check.label);
  const lowRiskReady = riskScore <= 20 && publishBlockReasons.length === 0 && validSourceStatuses.has(item.sourceStatus);
  const workflowStatus: AutoQaWorkflowStatus = lowRiskReady ? "ready_for_publish" : riskLevel === "medium" ? "needs_teacher_review" : firstBlockingStatus(checks);

  return {
    id: item.id,
    skill: item.skill,
    taskType: item.taskType,
    autoQaStatus: lowRiskReady ? "passed" : "failed",
    workflowStatus,
    riskScore,
    riskLevel,
    sourceStatus: item.sourceStatus,
    humanReviewRequired: !lowRiskReady,
    autoPublishEligible: lowRiskReady,
    publishBlocked: !lowRiskReady,
    publishBlockReasons,
    checks,
    approvedByAutoQaAt: lowRiskReady ? new Date().toISOString() : undefined,
  };
}

export function evaluateAutomatedContentQa(item: ContentItem) {
  return evaluateAutomatedQa(normalizeContentItemForAutoQa(item));
}

export function evaluateAutomatedQuestionQa(item: IELTSQuestion) {
  return evaluateAutomatedQa(normalizeQuestionForAutoQa(item));
}

export function canBatchPublishAfterAutoQa(result: Pick<AutoQaResult, "autoQaStatus" | "riskScore" | "publishBlocked" | "workflowStatus">) {
  return result.autoQaStatus === "passed" && result.workflowStatus === "ready_for_publish" && result.riskScore <= 20 && !result.publishBlocked;
}

export function canTrustedAutoPublish(result: AutoQaResult, mode: ContentPublishMode) {
  return mode === "trusted_auto_publish" && canBatchPublishAfterAutoQa(result) && validSourceStatuses.has(result.sourceStatus);
}

