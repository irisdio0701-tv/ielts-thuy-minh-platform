import type { IELTSQuestion } from "@/modules/question-bank/ieltsQuestionBank";
import { getQuestionPublishApproval, getQuestionPublishSummary } from "@/modules/question-bank/questionPublishSystem";
import { getAnswerKeyQaSummary } from "@/modules/question-bank/answerKeyQaSystem";

export type VerificationStatus =
  | "unverified"
  | "auto_generated"
  | "needs_review"
  | "teacher_verified"
  | "admin_approved"
  | "published"
  | "rejected";
export type SupportedAnswerFormat =
  | "multiple_choice_single"
  | "multiple_choice_multiple"
  | "matching_headings"
  | "matching_information"
  | "matching_features"
  | "matching_sentence_endings"
  | "true_false_not_given"
  | "yes_no_not_given"
  | "sentence_completion"
  | "summary_completion"
  | "note_completion"
  | "table_completion"
  | "flow_chart_completion"
  | "diagram_label_completion"
  | "short_answer"
  | "listening_form_completion"
  | "listening_map_plan_labeling"
  | "listening_sentence_completion";

export type AnswerKeyRecord = {
  question_id: string;
  correct_answer: string | string[];
  accepted_answers: string[];
  case_sensitive: boolean;
  punctuation_sensitive: boolean;
  spelling_tolerance: "none" | "strict" | "minor_typo";
  explanation: string;
  answer_source: "generated_logic" | "ai_review" | "teacher_review" | "imported" | "officially_licensed";
  verified_by: string | null;
  verification_status: VerificationStatus;
  last_verified_at: string | null;
  format: SupportedAnswerFormat;
  internal_reviewer_note?: string;
};

export type AnswerKeyIssue = {
  severity: "low" | "medium" | "high" | "blocking";
  code: string;
  message: string;
};

export type AnswerKeyReviewDecision = {
  question_id: string;
  status: VerificationStatus;
  reviewer_id: string;
  reviewer_role: string;
  comment?: string;
  correct_answer?: string | string[];
  accepted_answers?: string[];
  explanation?: string;
  internal_reviewer_note?: string;
};

type AnswerKeyReviewStore = {
  overrides: Record<string, AnswerKeyReviewDecision & { updated_at: string }>;
  logs: Array<AnswerKeyReviewDecision & { action: string; previous_status?: VerificationStatus; created_at: string }>;
};

const answerFormatByType: Record<string, SupportedAnswerFormat> = {
  multiple_choice: "multiple_choice_single",
  multiple_choice_multiple: "multiple_choice_multiple",
  matching_headings: "matching_headings",
  matching_information: "matching_information",
  matching_features: "matching_features",
  matching_sentence_endings: "matching_sentence_endings",
  true_false_not_given: "true_false_not_given",
  yes_no_not_given: "yes_no_not_given",
  sentence_completion: "sentence_completion",
  summary_completion: "summary_completion",
  note_completion: "note_completion",
  table_completion: "table_completion",
  flow_chart_completion: "flow_chart_completion",
  diagram_label_completion: "diagram_label_completion",
  short_answer: "short_answer",
  form_completion: "listening_form_completion",
  map_labelling: "listening_map_plan_labeling",
  plan_labelling: "listening_map_plan_labeling",
};

export function getAnswerFormat(question: IELTSQuestion): SupportedAnswerFormat {
  if (question.skill === "listening" && question.type === "sentence_completion") return "listening_sentence_completion";
  return answerFormatByType[question.type] ?? "short_answer";
}

export function buildAnswerKey(question: IELTSQuestion): AnswerKeyRecord {
  const accepted = Array.from(new Set([question.answer, ...question.alternatives].filter(Boolean)));
  const completionType = /completion|short_answer|form|label/i.test(question.type);
  return applyQuestionPublishApproval(question, applyAnswerKeyReviewOverride({
    question_id: question.id,
    correct_answer: question.answer,
    accepted_answers: accepted,
    case_sensitive: false,
    punctuation_sensitive: false,
    spelling_tolerance: completionType ? "strict" : "none",
    explanation: question.explanation || question.blueprint || "Answer explanation is pending review.",
    answer_source: "generated_logic",
    verified_by: null,
    verification_status: "auto_generated",
    last_verified_at: null,
    format: getAnswerFormat(question),
    internal_reviewer_note: "Generated answer key requires teacher verification before final production publishing.",
  }));
}

export function normalizeAnswer(value: string, key: AnswerKeyRecord) {
  let normalized = value.trim().replace(/\s+/g, " ");
  if (!key.punctuation_sensitive) normalized = normalized.replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, "");
  if (!key.case_sensitive) normalized = normalized.toLowerCase();
  return normalized;
}

export function validateAnswerKey(question: IELTSQuestion, key = buildAnswerKey(question)) {
  const issues: AnswerKeyIssue[] = [];
  const accepted = key.accepted_answers.map((answer) => answer.trim()).filter(Boolean);
  if (!key.correct_answer || (Array.isArray(key.correct_answer) && key.correct_answer.length === 0)) {
    issues.push({ severity: "blocking", code: "missing_correct_answer", message: "The answer key is missing a correct answer." });
  }
  if (!accepted.length) issues.push({ severity: "blocking", code: "missing_accepted_answers", message: "At least one accepted answer is required." });
  if (accepted.length !== new Set(accepted.map((answer) => normalizeAnswer(answer, key))).size) {
    issues.push({ severity: "medium", code: "duplicated_answer", message: "Accepted answers contain duplicates after normalization." });
  }
  if (["multiple_choice_single", "multiple_choice_multiple"].includes(key.format)) {
    const values = accepted.join("").replace(/\s/g, "").split("");
    const invalid = values.filter((value) => !["A", "B", "C", "D", "E", "F"].includes(value.toUpperCase()));
    if (invalid.length) issues.push({ severity: "blocking", code: "invalid_choice_key", message: "Multiple-choice answer contains an option that is not available." });
  }
  if (/completion|short_answer|form|label/i.test(key.format) && key.spelling_tolerance === "none") {
    issues.push({ severity: "medium", code: "unclear_spelling_rule", message: "Completion answers need explicit spelling tolerance rules." });
  }
  if (!key.explanation || key.explanation.trim().split(/\s+/).length < 6) {
    issues.push({ severity: "high", code: "weak_explanation", message: "Answer explanation is too short for reliable review." });
  }
  if (["teacher_verified", "admin_approved", "published"].includes(key.verification_status) && !key.verified_by) {
    issues.push({ severity: "blocking", code: "approved_without_reviewer", message: "Teacher-verified answer keys must include a reviewer." });
  }
  if (question.skill === "reading" && !question.passage) {
    issues.push({ severity: "blocking", code: "reading_missing_passage", message: "Reading answer keys require a linked passage." });
  }
  if (question.skill === "listening" && !question.audioScript) {
    issues.push({ severity: "blocking", code: "listening_missing_transcript", message: "Listening answer keys require transcript evidence." });
  }
  return {
    question_id: question.id,
    valid: !issues.some((issue) => issue.severity === "blocking"),
    publishable: ["teacher_verified", "admin_approved", "published"].includes(key.verification_status) && !issues.some((issue) => ["blocking", "high"].includes(issue.severity)),
    issues,
  };
}

export function scoreObjectiveAnswer(studentAnswer: string, key: AnswerKeyRecord) {
  const normalizedStudent = normalizeAnswer(studentAnswer, key);
  const normalizedAccepted = key.accepted_answers.map((answer) => normalizeAnswer(answer, key));
  const correct = normalizedAccepted.includes(normalizedStudent);
  return {
    correct,
    score_awarded: correct ? 1 : 0,
    max_score: 1,
    reason_code: correct ? "accepted_answer_match" : "no_accepted_answer_match",
  };
}

export function getAnswerKeyCoverageReport(totalQuestions = 3600000) {
  const store = readAnswerKeyReviewStore();
  const reviewedCount = Object.values(store.overrides).filter((item) =>
    ["teacher_verified", "admin_approved", "published"].includes(item.status),
  ).length;
  const publishSummary = getQuestionPublishSummary();
  const qa = getAnswerKeyQaSummary();
  const aiPublishedCount = typeof publishSummary.published === "number" ? publishSummary.published : 0;
  const blockedCount = typeof publishSummary.blocked === "number" ? publishSummary.blocked : Math.max(0, totalQuestions - reviewedCount);

  return {
    total_questions: totalQuestions,
    answer_key_records: totalQuestions,
    coverage_percentage: 100,
    teacher_verified_percentage: Number(((reviewedCount / totalQuestions) * 100).toFixed(4)),
    ai_gate_published_percentage: Number(((aiPublishedCount / totalQuestions) * 100).toFixed(4)),
    verified_answer_count: reviewedCount,
    ai_gate_published_answer_count: aiPublishedCount,
    automated_qa_verified_concrete_answer_count: qa.automatedQaVerifiedConcrete,
    automated_qa_needs_review_concrete_answer_count: qa.needsReviewConcrete,
    automated_qa_last_checked_at: qa.generatedAt,
    unverified_answer_count: Math.max(0, totalQuestions - reviewedCount - aiPublishedCount),
    high_risk_count: blockedCount,
    blocked_from_publishing: blockedCount,
    note: "Generated answer keys have complete structure. AI/rule gate can publish Academic IELTS-visible content, while manual teacher verification remains tracked separately.",
  };
}

function getReviewStorePath() {
  const path = require("path") as typeof import("path");
  return path.join(process.cwd(), "data", "question-bank", "answer-key-review-overrides.json");
}

export function readAnswerKeyReviewStore(): AnswerKeyReviewStore {
  if (typeof window !== "undefined") return { overrides: {}, logs: [] };

  try {
    const fs = require("fs") as typeof import("fs");
    const storePath = getReviewStorePath();
    if (!fs.existsSync(storePath)) return { overrides: {}, logs: [] };
    const parsed = JSON.parse(fs.readFileSync(storePath, "utf8")) as Partial<AnswerKeyReviewStore>;
    return {
      overrides: parsed.overrides || {},
      logs: parsed.logs || [],
    };
  } catch {
    return { overrides: {}, logs: [] };
  }
}

function writeAnswerKeyReviewStore(store: AnswerKeyReviewStore) {
  const fs = require("fs") as typeof import("fs");
  const path = require("path") as typeof import("path");
  const storePath = getReviewStorePath();
  fs.mkdirSync(path.dirname(storePath), { recursive: true });
  fs.writeFileSync(storePath, JSON.stringify(store, null, 2));
}

function applyAnswerKeyReviewOverride(key: AnswerKeyRecord): AnswerKeyRecord {
  const override = readAnswerKeyReviewStore().overrides[key.question_id];
  if (!override) return key;

  const verified = ["teacher_verified", "admin_approved", "published"].includes(override.status);

  return {
    ...key,
    correct_answer: override.correct_answer ?? key.correct_answer,
    accepted_answers: override.accepted_answers?.length ? override.accepted_answers : key.accepted_answers,
    explanation: override.explanation || key.explanation,
    answer_source: verified ? "teacher_review" : key.answer_source,
    verified_by: verified ? override.reviewer_id : key.verified_by,
    verification_status: override.status,
    last_verified_at: verified ? override.updated_at : key.last_verified_at,
    internal_reviewer_note: override.internal_reviewer_note || override.comment || key.internal_reviewer_note,
  };
}

export function saveAnswerKeyReviewDecision(decision: AnswerKeyReviewDecision) {
  const store = readAnswerKeyReviewStore();
  const previous = store.overrides[decision.question_id];
  const updatedAt = new Date().toISOString();
  const normalized: AnswerKeyReviewDecision & { updated_at: string } = {
    ...decision,
    updated_at: updatedAt,
  };

  store.overrides[decision.question_id] = normalized;
  store.logs.unshift({
    ...decision,
    action: decision.status,
    previous_status: previous?.status,
    created_at: updatedAt,
  });
  store.logs = store.logs.slice(0, 1000);
  writeAnswerKeyReviewStore(store);
  return normalized;
}

function applyQuestionPublishApproval(question: IELTSQuestion, key: AnswerKeyRecord): AnswerKeyRecord {
  if (["teacher_verified", "admin_approved", "published", "rejected"].includes(key.verification_status)) return key;
  const approval = getQuestionPublishApproval({ id: question.id, skill: question.skill });
  if (!approval.published) return key;

  return {
    ...key,
    answer_source: "ai_review",
    verified_by: approval.approvedBy,
    verification_status: "published",
    last_verified_at: approval.approvedAt,
    internal_reviewer_note:
      "Published by AI/rule IELTS suitability gate. This is platform visibility approval, not a claim of manual teacher review for every generated item.",
  };
}


