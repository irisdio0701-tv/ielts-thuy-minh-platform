import type { IELTSQuestion, QuestionSkill } from "@/modules/question-bank/ieltsQuestionBank";

export type IELTSContentClassification =
  | "KEEP"
  | "KEEP_NEEDS_REVIEW"
  | "BLOCK"
  | "DELETE_CANDIDATE"
  | "ARCHIVE_INSTEAD_OF_DELETE"
  | "UNKNOWN_REVIEW_REQUIRED";

export type IELTSContentAuditInput = Partial<IELTSQuestion> & {
  id: string;
  skill?: QuestionSkill | string;
  linkedAttemptCount?: number;
  sourceFile?: string;
};

export type IELTSContentClassificationResult = {
  id: string;
  skill: QuestionSkill | "unknown";
  taskType: string;
  currentStatus: string;
  classification: IELTSContentClassification;
  confidence: number;
  reasons: string[];
  missingFields: string[];
  recommendedAction: string;
  safeToHardDelete: boolean;
  linkedAttemptCount: number;
  sourceFile?: string;
  detectedExamFamily: "IELTS" | "PTE" | "TOEFL" | "TOEIC" | "DUOLINGO" | "GENERIC_ENGLISH" | "UNKNOWN";
};

const IELTS_LISTENING_PATTERNS = [
  /multiple\s*choice|mcq/iu,
  /matching/iu,
  /map|plan|diagram.*label|labell?ing/iu,
  /form\s*completion|complete\s+the\s+form/iu,
  /note\s*completion|complete\s+the\s+notes?/iu,
  /table\s*completion|complete\s+the\s+table/iu,
  /flow[-\s]?chart\s*completion|flow[-\s]?chart/iu,
  /summary\s*completion/iu,
  /sentence\s*completion/iu,
  /short[-\s]?answer/iu,
  /fill\s+in\s+the\s+blank|completion/iu,
];

const IELTS_READING_PATTERNS = [
  /multiple\s*choice|mcq/iu,
  /true\s*\/\s*false\s*\/\s*not\s*given|true\s+false\s+not\s+given|tfng/iu,
  /yes\s*\/\s*no\s*\/\s*not\s*given|yes\s+no\s+not\s+given|ynng/iu,
  /matching\s+headings?/iu,
  /matching\s+information/iu,
  /matching\s+features?/iu,
  /matching\s+sentence\s+endings?/iu,
  /sentence\s*completion/iu,
  /summary\s*completion/iu,
  /note\s*completion/iu,
  /table\s*completion/iu,
  /flow[-\s]?chart\s*completion|flow[-\s]?chart/iu,
  /diagram.*label|labell?ing/iu,
  /short[-\s]?answer/iu,
  /fill\s+in\s+the\s+blank|completion/iu,
];

const IELTS_WRITING_PATTERNS = [
  /academic\s+task\s*1|task\s*1/iu,
  /line\s+graph|bar\s+chart|pie\s+chart|table|mixed\s+chart|process|map|diagram|flow\s+diagram/iu,
  /academic\s+task\s*2|task\s*2|essay/iu,
  /agree\s*\/\s*disagree|opinion|discussion|advantages?|disadvantages?|problem\s*solution|two[-\s]?part|direct\s+question/iu,
];

const IELTS_SPEAKING_PATTERNS = [
  /part\s*1|introduction|interview|familiar\s+topic/iu,
  /part\s*2|cue\s+card|long\s+turn|one\s+minute\s+preparation|2\s+minutes?\s+speaking/iu,
  /part\s*3|discussion|follow[-\s]?up|abstract/iu,
  /speaking\s+examiner|ielts\s+speaking/iu,
];

const PTE_PATTERNS = [
  /\bPTE\b|Pearson\s+Test|Pearson\s+Academic/iu,
  /read\s+aloud/iu,
  /repeat\s+sentence/iu,
  /describe\s+image/iu,
  /retell\s+lecture/iu,
  /answer\s+short\s+question/iu,
  /summari[sz]e\s+spoken\s+text/iu,
  /write\s+from\s+dictation/iu,
  /read\s+and\s+write\s+fill\s+in\s+the\s+blanks/iu,
];

const TOEFL_PATTERNS = [
  /\bTOEFL\b|iBT/iu,
  /integrated\s+writing/iu,
  /independent\s+speaking/iu,
  /toefl\s+lecture|toefl\s+campus\s+conversation/iu,
];

const TOEIC_PATTERNS = [
  /\bTOEIC\b/iu,
  /photo\s+description/iu,
  /question[-\s]?response/iu,
  /toeic\s+part/iu,
];

const DUOLINGO_PATTERNS = [
  /duolingo\s+english\s+test|\bDET\b/iu,
  /listen\s+and\s+type/iu,
  /read\s+aloud\s+sentence/iu,
  /describe\s+image\s+in\s+one\s+minute/iu,
];

const GENERIC_ENGLISH_PATTERNS = [
  /grammar\s+quiz|vocabulary\s+quiz|vocab\s+drill|grammar\s+drill/iu,
  /choose\s+the\s+correct\s+grammar|fill\s+the\s+grammar\s+gap/iu,
  /school\s+exam|classroom\s+exercise/iu,
];

const PLACEHOLDER_PATTERNS = [
  /lorem\s+ipsum/iu,
  /coming\s+soon/iu,
  /placeholder/iu,
  /sample\s+question\s+only/iu,
  /demo\s+question/iu,
  /^DRAFT\s+/iu,
  /title-derived\s+source\s+metadata\s+only/iu,
  /metadata\s+only/iu,
  /OpenAI\s+was\s+unavailable|current\s+quota/iu,
];

const OFFICIAL_COPYRIGHT_RISK_PATTERNS = [
  /official\s+ielts\s+question/iu,
  /cambridge\s+ielts/iu,
  /source:\s*cambridge/iu,
  /taken\s+from\s+ielts\.org/iu,
  /past\s+paper/iu,
  /real\s+ielts\s+exam\s+question/iu,
];

function asText(value: unknown): string {
  if (typeof value === "string") return value;
  if (value == null) return "";
  if (Array.isArray(value)) return value.map(asText).filter(Boolean).join(" ");
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return "";
    }
  }
  return String(value);
}

function wordCount(value: unknown) {
  return asText(value).trim().split(/\s+/u).filter(Boolean).length;
}

function combinedText(item: Partial<IELTSQuestion>) {
  return [
    item.id,
    item.skill,
    item.type,
    item.typeLabel,
    item.topic,
    item.subtopic,
    item.question,
    item.passageTitle,
    item.passage,
    item.audioScript,
    item.answer,
    item.alternatives,
    item.explanation,
    item.blueprint,
    item.rubric,
    item.status,
    item.sourcePack,
  ].map(asText).filter(Boolean).join("\n");
}

function matchesAny(text: string, patterns: RegExp[]) {
  return patterns.some((pattern) => pattern.test(text));
}

function normalizeSkill(value: unknown): QuestionSkill | "unknown" {
  const skill = asText(value).toLowerCase();
  if (skill === "reading" || skill === "listening" || skill === "writing" || skill === "speaking") return skill;
  return "unknown";
}

function normalizeStatus(value: unknown) {
  const raw = asText(value).toLowerCase();
  if (raw.includes("published")) return "published";
  if (raw.includes("teacher_verified") || raw.includes("admin_approved")) return "teacher_verified";
  if (raw.includes("student_ready")) return "student_ready";
  if (raw.includes("archive")) return "archived";
  if (raw.includes("blocked") || raw.includes("quarantine")) return "blocked";
  if (raw.includes("review")) return "needs_review";
  if (raw.includes("draft")) return "draft";
  if (raw.includes("auto") || raw.includes("generated") || raw.includes("synthetic")) return "needs_review";
  return raw || "unknown";
}

function hasObjectiveEvidence(item: IELTSContentAuditInput) {
  const evidence = [item.blueprint, item.explanation, item.audioScript].map(asText).filter(Boolean).join(" ");
  if (normalizeSkill(item.skill) === "reading") return /paragraph|passage|evidence|highlight|sentence|section|line/iu.test(evidence);
  if (normalizeSkill(item.skill) === "listening") return /timestamp|transcript|recording|speaker|audio|heard|evidence|at\s+\d/iu.test(evidence);
  return true;
}

export function isIELTSListeningTaskType(value: unknown) {
  return matchesAny(asText(value), IELTS_LISTENING_PATTERNS);
}

export function isIELTSReadingTaskType(value: unknown) {
  return matchesAny(asText(value), IELTS_READING_PATTERNS);
}

export function isIELTSWritingTaskType(value: unknown) {
  return matchesAny(asText(value), IELTS_WRITING_PATTERNS);
}

export function isIELTSSpeakingTaskType(value: unknown) {
  return matchesAny(asText(value), IELTS_SPEAKING_PATTERNS);
}

export function detectPTEContent(item: Partial<IELTSQuestion>) {
  return matchesAny(combinedText(item), PTE_PATTERNS);
}

export function detectTOEFLContent(item: Partial<IELTSQuestion>) {
  return matchesAny(combinedText(item), TOEFL_PATTERNS);
}

export function detectTOEICContent(item: Partial<IELTSQuestion>) {
  return matchesAny(combinedText(item), TOEIC_PATTERNS);
}

export function detectDuolingoContent(item: Partial<IELTSQuestion>) {
  return matchesAny(combinedText(item), DUOLINGO_PATTERNS);
}

export function detectGenericEnglishContent(item: Partial<IELTSQuestion>) {
  const text = combinedText(item);
  const skill = normalizeSkill(item.skill);
  if (matchesAny(text, GENERIC_ENGLISH_PATTERNS)) return true;
  if ((skill === "reading" || skill === "listening") && !asText(item.passage).trim() && !asText(item.audioScript).trim() && /grammar|vocabulary|synonym|antonym|phrasal\s+verb/iu.test(text)) return true;
  return false;
}

export function detectPlaceholderContent(item: Partial<IELTSQuestion>) {
  return matchesAny(combinedText(item), PLACEHOLDER_PATTERNS);
}

export function isKnownNonIELTSType(item: Partial<IELTSQuestion>) {
  return detectPTEContent(item) || detectTOEFLContent(item) || detectTOEICContent(item) || detectDuolingoContent(item) || detectGenericEnglishContent(item);
}

export function getDetectedExamFamily(item: Partial<IELTSQuestion>): IELTSContentClassificationResult["detectedExamFamily"] {
  if (detectPTEContent(item)) return "PTE";
  if (detectTOEFLContent(item)) return "TOEFL";
  if (detectTOEICContent(item)) return "TOEIC";
  if (detectDuolingoContent(item)) return "DUOLINGO";
  if (detectGenericEnglishContent(item)) return "GENERIC_ENGLISH";
  const skill = normalizeSkill(item.skill);
  const taskText = `${asText(item.type)} ${asText(item.typeLabel)} ${asText(item.question)}`;
  if (
    (skill === "listening" && isIELTSListeningTaskType(taskText))
    || (skill === "reading" && isIELTSReadingTaskType(taskText))
    || (skill === "writing" && isIELTSWritingTaskType(taskText))
    || (skill === "speaking" && isIELTSSpeakingTaskType(taskText))
  ) return "IELTS";
  return "UNKNOWN";
}

export function hasRequiredIELTSFields(item: IELTSContentAuditInput) {
  return getIELTSBlockingReasons(item).length === 0;
}

export function getIELTSBlockingReasons(item: IELTSContentAuditInput) {
  const reasons: string[] = [];
  const skill = normalizeSkill(item.skill);
  const taskText = `${asText(item.type)} ${asText(item.typeLabel)} ${asText(item.question)}`;
  const questionText = asText(item.question).trim();
  const sourcePack = asText(item.sourcePack).trim();
  const answer = asText(item.answer).trim();
  const explanation = asText(item.explanation).trim();

  if (skill === "unknown") reasons.push("missing_or_invalid_skill");
  if (!sourcePack) reasons.push("missing_source_trace");
  if (matchesAny(combinedText(item), OFFICIAL_COPYRIGHT_RISK_PATTERNS)) reasons.push("official_or_copyright_source_risk");
  const allowsShortListeningPrompt =
    skill === "listening"
    && Boolean(answer)
    && explanation.length >= 20
    && wordCount(item.audioScript) >= 40
    && isIELTSListeningTaskType(taskText);
  if (!questionText || (questionText.length < 12 && !allowsShortListeningPrompt)) reasons.push("missing_or_short_prompt");

  if (skill === "listening") {
    if (!isIELTSListeningTaskType(taskText)) reasons.push("invalid_or_unclear_listening_task_type");
    if (!asText(item.audioPath).trim() || asText(item.audioStatus) !== "available") reasons.push("missing_playable_audio");
    if (wordCount(item.audioScript) < 40) reasons.push("missing_or_short_transcript");
    if (!answer && !(item.alternatives ?? []).length) reasons.push("missing_answer_key");
    if (explanation.length < 20) reasons.push("missing_or_short_explanation");
    if (!hasObjectiveEvidence(item)) reasons.push("missing_transcript_or_timestamp_evidence");
  }

  if (skill === "reading") {
    if (!isIELTSReadingTaskType(taskText)) reasons.push("invalid_or_unclear_reading_task_type");
    if (wordCount(item.passage) < 120) reasons.push("missing_or_short_academic_reading_passage");
    if (!answer && !(item.alternatives ?? []).length) reasons.push("missing_answer_key");
    if (explanation.length < 20) reasons.push("missing_or_short_explanation");
    if (!hasObjectiveEvidence(item)) reasons.push("missing_paragraph_or_sentence_evidence");
  }

  if (skill === "writing") {
    if (!isIELTSWritingTaskType(taskText)) reasons.push("invalid_or_unclear_writing_task_type");
    if (questionText.length < 50) reasons.push("missing_or_short_writing_prompt");
    if (!/Task|Response|Achievement|Coherence|Lexical|Grammar|Grammatical/iu.test(asText(item.rubric))) reasons.push("missing_ielts_writing_rubric");
  }

  if (skill === "speaking") {
    if (!isIELTSSpeakingTaskType(taskText)) reasons.push("invalid_or_unclear_speaking_part_or_task_type");
    if (questionText.length < 20) reasons.push("missing_or_short_speaking_prompt");
    if (!/Fluency|Lexical|Grammar|Pronunciation/iu.test(asText(item.rubric))) reasons.push("missing_ielts_speaking_rubric");
    if (!/minute|second|preparation|speaking\s+time|long\s+turn|4\s*[-–]\s*5|11\s*[-–]\s*14|one\s+minute|two\s+minutes?/iu.test([item.type, item.typeLabel, item.question, item.blueprint, item.rubric].map(asText).join(" "))) {
      reasons.push("missing_ielts_speaking_timing_metadata");
    }
  }

  return Array.from(new Set(reasons));
}

export function canKeepForIELTSPlatform(item: IELTSContentAuditInput) {
  const result = classifyContentItemForIELTS(item);
  return result.classification === "KEEP" || result.classification === "KEEP_NEEDS_REVIEW" || result.classification === "BLOCK";
}

export function shouldDeleteAsNonIELTS(item: IELTSContentAuditInput) {
  const result = classifyContentItemForIELTS(item);
  return result.classification === "DELETE_CANDIDATE" && result.safeToHardDelete;
}

function recommendationFor(classification: IELTSContentClassification) {
  if (classification === "KEEP") return "Keep active for verified IELTS practice.";
  if (classification === "KEEP_NEEDS_REVIEW") return "Keep as IELTS-like content but require teacher/admin review before student use.";
  if (classification === "BLOCK") return "Block from student platform until missing IELTS requirements are fixed.";
  if (classification === "DELETE_CANDIDATE") return "Remove from active IELTS platform; hard delete only if no historical dependencies exist.";
  if (classification === "ARCHIVE_INSTEAD_OF_DELETE") return "Archive because the item is non-IELTS but has historical dependencies.";
  return "Send to human review; the classifier cannot decide safely.";
}

export function classifyContentItemForIELTS(item: IELTSContentAuditInput): IELTSContentClassificationResult {
  const skill = normalizeSkill(item.skill);
  const currentStatus = normalizeStatus(item.status);
  const linkedAttemptCount = Number(item.linkedAttemptCount ?? 0) || 0;
  const reasons: string[] = [];
  const missingFields = getIELTSBlockingReasons(item);
  const examFamily = getDetectedExamFamily(item);
  let classification: IELTSContentClassification = "UNKNOWN_REVIEW_REQUIRED";
  let confidence = 0.5;

  if (isKnownNonIELTSType(item)) {
    reasons.push(`detected_non_ielts_exam_family_${examFamily.toLowerCase()}`);
    classification = linkedAttemptCount > 0 ? "ARCHIVE_INSTEAD_OF_DELETE" : "DELETE_CANDIDATE";
    confidence = 0.94;
  } else if (detectPlaceholderContent(item)) {
    reasons.push("placeholder_or_metadata_only_content");
    classification = linkedAttemptCount > 0 ? "ARCHIVE_INSTEAD_OF_DELETE" : "DELETE_CANDIDATE";
    confidence = 0.92;
  } else if (skill === "unknown") {
    reasons.push("unknown_skill");
    classification = "UNKNOWN_REVIEW_REQUIRED";
    confidence = 0.62;
  } else if (missingFields.length > 0) {
    reasons.push(...missingFields);
    classification = "BLOCK";
    confidence = 0.82;
  } else if (!["teacher_verified", "student_ready", "published"].includes(currentStatus)) {
    reasons.push("ielts_like_but_not_teacher_or_admin_verified");
    classification = "KEEP_NEEDS_REVIEW";
    confidence = 0.86;
  } else {
    reasons.push("ielts_valid_and_required_fields_present");
    classification = "KEEP";
    confidence = 0.9;
  }

  const safeToHardDelete = classification === "DELETE_CANDIDATE" && linkedAttemptCount === 0;

  return {
    id: item.id,
    skill,
    taskType: asText(item.type || item.typeLabel || "unknown") || "unknown",
    currentStatus,
    classification,
    confidence,
    reasons: Array.from(new Set(reasons)),
    missingFields,
    recommendedAction: recommendationFor(classification),
    safeToHardDelete,
    linkedAttemptCount,
    sourceFile: item.sourceFile,
    detectedExamFamily: examFamily,
  };
}
