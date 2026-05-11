import type { IELTSQuestion, QuestionSkill } from "@/modules/question-bank/ieltsQuestionBank";
import { getQuestionReadiness } from "@/modules/question-bank/ieltsQuestionBank";
import { validateAcademicIntegrity } from "./ieltsAcademicIntegrity";

export const CONTENT_LIFECYCLE_STATUSES = [
  "imported",
  "draft",
  "auto_qa_pending",
  "auto_qa_passed",
  "auto_qa_failed",
  "blocked",
  "blocked_fake_or_placeholder",
  "blocked_missing_source",
  "blocked_missing_answer",
  "blocked_missing_evidence",
  "blocked_invalid_structure",
  "blocked_copyright_risk",
  "needs_review",
  "needs_teacher_review",
  "needs_admin_review",
  "teacher_verified",
  "student_ready",
  "ready_for_publish",
  "published",
  "archived",
] as const;

export type ContentLifecycleStatus = typeof CONTENT_LIFECYCLE_STATUSES[number];

export type ValidationResult = {
  valid: boolean;
  status: ContentLifecycleStatus;
  blockingReasons: string[];
  warnings: string[];
  requiredFields: string[];
  qualityScore: number;
};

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

function hasText(value: unknown, minLength = 1) {
  return asText(value).trim().length >= minLength;
}

function normalizeRawStatus(value: unknown): ContentLifecycleStatus {
  const raw = asText(value).toLowerCase();
  if (raw.includes("archived")) return "archived";
  if (raw.includes("published")) return "published";
  if (raw.includes("ready_for_publish")) return "ready_for_publish";
  if (raw.includes("needs_admin_review")) return "needs_admin_review";
  if (raw.includes("needs_teacher_review")) return "needs_teacher_review";
  if (raw.includes("auto_qa_passed")) return "auto_qa_passed";
  if (raw.includes("auto_qa_failed")) return "auto_qa_failed";
  if (raw.includes("auto_qa_pending")) return "auto_qa_pending";
  if (raw.includes("blocked_fake_or_placeholder")) return "blocked_fake_or_placeholder";
  if (raw.includes("blocked_missing_source")) return "blocked_missing_source";
  if (raw.includes("blocked_missing_answer")) return "blocked_missing_answer";
  if (raw.includes("blocked_missing_evidence")) return "blocked_missing_evidence";
  if (raw.includes("blocked_invalid_structure")) return "blocked_invalid_structure";
  if (raw.includes("blocked_copyright_risk")) return "blocked_copyright_risk";
  if (raw.includes("teacher_verified")) return "teacher_verified";
  if (raw.includes("student_ready")) return "student_ready";
  if (raw.includes("blocked") || raw.includes("quarantine")) return "blocked";
  if (raw.includes("review")) return "needs_review";
  if (raw.includes("draft")) return "draft";
  if (raw.includes("import")) return "imported";
  return "needs_review";
}

function scoreFrom(blockingReasons: string[], warnings: string[], requiredFields: string[]) {
  const total = Math.max(requiredFields.length, 1);
  const penalty = blockingReasons.length * 18 + warnings.length * 7;
  return Math.max(0, Math.min(100, 100 - penalty - Math.max(0, total - requiredFields.length) * 2));
}

function withCommonValidation(item: IELTSQuestion, requiredFields: string[], blockingReasons: string[], warnings: string[]) {
  const readiness = getQuestionReadiness(item);
  blockingReasons.push(...readiness.reasons);
  const integrity = validateAcademicIntegrity(item);
  blockingReasons.push(...integrity.blockingReasons);
  warnings.push(...integrity.warnings);
  if (!hasText(item.question, 20)) blockingReasons.push("Question prompt is missing or too short.");
  if (!hasText(item.explanation, 20) && (item.skill === "reading" || item.skill === "listening")) {
    blockingReasons.push("Objective question explanation is missing or too short.");
  }
  if (!hasText(item.answer) && (item.skill === "reading" || item.skill === "listening")) {
    blockingReasons.push("Objective answer key is missing.");
  }
  if (item.status?.toLowerCase().includes("auto")) {
    warnings.push("Item is auto-audited and should still receive teacher/admin review before final publishing.");
  }
  return { requiredFields, blockingReasons, warnings };
}

export function validateReadingItem(item: IELTSQuestion): ValidationResult {
  const requiredFields = ["passage", "question", "answer key", "explanation", "question type", "difficulty/level", "evidence"];
  const blockingReasons: string[] = [];
  const warnings: string[] = [];
  withCommonValidation(item, requiredFields, blockingReasons, warnings);
  if (wordCount(item.passage) < 120) blockingReasons.push("Reading passage is too short for IELTS-style practice.");
  if (!hasText(item.type)) blockingReasons.push("Reading question type is missing.");
  if (!hasText(item.level)) blockingReasons.push("Reading difficulty/level is missing.");
  return finalizeValidation(item, requiredFields, blockingReasons, warnings);
}

export function validateListeningItem(item: IELTSQuestion): ValidationResult {
  const requiredFields = ["audio", "transcript", "question", "answer key", "explanation", "section metadata", "task type"];
  const blockingReasons: string[] = [];
  const warnings: string[] = [];
  withCommonValidation(item, requiredFields, blockingReasons, warnings);
  if (!hasText(item.audioPath)) blockingReasons.push("Listening audio is missing.");
  if (item.audioStatus !== "available") blockingReasons.push("Listening audio is not marked available.");
  if (wordCount(item.audioScript) < 40) blockingReasons.push("Listening transcript/audio script is missing or too short.");
  if (!hasText(item.type)) blockingReasons.push("Listening task type is missing.");
  return finalizeValidation(item, requiredFields, blockingReasons, warnings);
}

export function validateWritingItem(item: IELTSQuestion): ValidationResult {
  const requiredFields = ["prompt", "task type", "timing", "rubric", "minimum word count", "module"];
  const blockingReasons: string[] = [];
  const warnings: string[] = [];
  withCommonValidation(item, requiredFields, blockingReasons, warnings);
  const combined = `${asText(item.type)} ${asText(item.typeLabel)} ${asText(item.question)}`;
  if (!/task|essay|letter|graph|chart|table|map|process/iu.test(combined)) {
    blockingReasons.push("Writing task type does not clearly map to IELTS Task 1 or Task 2.");
  }
  if (!/Task|Response|Achievement|Coherence|Lexical|Grammar|Grammatical/iu.test(asText(item.rubric))) {
    blockingReasons.push("Writing rubric is missing IELTS criteria.");
  }
  if (wordCount(item.question) < 12) blockingReasons.push("Writing prompt is too short.");
  return finalizeValidation(item, requiredFields, blockingReasons, warnings);
}

export function validateSpeakingItem(item: IELTSQuestion): ValidationResult {
  const requiredFields = ["part", "prompt", "timing", "rubric", "examiner flow"];
  const blockingReasons: string[] = [];
  const warnings: string[] = [];
  withCommonValidation(item, requiredFields, blockingReasons, warnings);
  const combined = `${asText(item.type)} ${asText(item.typeLabel)} ${asText(item.question)}`;
  if (!/part\s*[123]|cue|interview|discussion|speaking/iu.test(combined)) {
    blockingReasons.push("Speaking item does not clearly map to IELTS Speaking Part 1, Part 2, or Part 3.");
  }
  if (!/Fluency|Lexical|Grammar|Pronunciation/iu.test(asText(item.rubric))) {
    blockingReasons.push("Speaking rubric is missing IELTS criteria.");
  }
  return finalizeValidation(item, requiredFields, blockingReasons, warnings);
}

export function validateQuestionForLifecycle(item: IELTSQuestion): ValidationResult {
  if (item.skill === "reading") return validateReadingItem(item);
  if (item.skill === "listening") return validateListeningItem(item);
  if (item.skill === "writing") return validateWritingItem(item);
  return validateSpeakingItem(item);
}

export function getBlockingReasons(item: IELTSQuestion) {
  return validateQuestionForLifecycle(item).blockingReasons;
}

export function canUseInMockTest(item: IELTSQuestion) {
  const result = validateQuestionForLifecycle(item);
  return result.valid && (result.status === "student_ready" || result.status === "published" || result.status === "teacher_verified");
}

export function canPublishQuestion(item: IELTSQuestion) {
  const result = validateQuestionForLifecycle(item);
  const raw = normalizeRawStatus(item.status);
  return result.valid && (raw === "teacher_verified" || raw === "student_ready" || raw === "ready_for_publish" || raw === "published");
}

export function skillValidationFor(item: IELTSQuestion, skill: QuestionSkill) {
  if (skill === "reading") return validateReadingItem(item);
  if (skill === "listening") return validateListeningItem(item);
  if (skill === "writing") return validateWritingItem(item);
  return validateSpeakingItem(item);
}

function finalizeValidation(
  item: IELTSQuestion,
  requiredFields: string[],
  blockingReasons: string[],
  warnings: string[],
): ValidationResult {
  const uniqueBlocking = Array.from(new Set(blockingReasons));
  const uniqueWarnings = Array.from(new Set(warnings));
  const raw = normalizeRawStatus(item.status);
  const valid = uniqueBlocking.length === 0;
  let status: ContentLifecycleStatus = raw;
  if (raw === "archived") status = "archived";
  else if (!valid) status = "blocked";
  else if (raw === "published") status = "published";
  else if (raw === "ready_for_publish") status = "ready_for_publish";
  else if (raw === "auto_qa_passed") status = "auto_qa_passed";
  else if (raw === "teacher_verified") status = "teacher_verified";
  else if (raw === "student_ready") status = "student_ready";
  else status = "needs_review";
  return {
    valid,
    status,
    blockingReasons: uniqueBlocking,
    warnings: uniqueWarnings,
    requiredFields,
    qualityScore: scoreFrom(uniqueBlocking, uniqueWarnings, requiredFields),
  };
}
