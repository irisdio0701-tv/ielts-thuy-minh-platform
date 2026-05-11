import { getIeltsSuitabilitySummary } from "@/modules/question-bank/ieltsSuitabilitySystem";
import { getAcademicIeltsFilterSummary } from "@/modules/question-bank/academicIeltsFilterSystem";
import { getQuestionPublishSummary } from "@/modules/question-bank/questionPublishSystem";

export type ContentReviewStatus = "draft" | "pending_review" | "needs_revision" | "approved" | "published" | "rejected" | "archived";
export type ReviewDimension = "Academic quality" | "IELTS relevance" | "Difficulty accuracy" | "Answer key correctness" | "Explanation quality" | "Passage quality" | "Audio quality" | "Copyright safety" | "Grammar quality" | "Formatting quality" | "Student usability";
export type IssueFlag = "Missing answer key" | "Weak explanation" | "Unclear question" | "Poor passage" | "Missing audio" | "Suspected duplicate" | "Suspected copyright issue" | "Wrong difficulty" | "Formatting issue" | "Needs teacher review";

export const reviewStatuses: ContentReviewStatus[] = ["draft", "pending_review", "needs_revision", "approved", "published", "rejected", "archived"];
export const reviewDimensions: ReviewDimension[] = ["Academic quality", "IELTS relevance", "Difficulty accuracy", "Answer key correctness", "Explanation quality", "Passage quality", "Audio quality", "Copyright safety", "Grammar quality", "Formatting quality", "Student usability"];
export const reviewerChecklist = [
  "Is the question clear?",
  "Is the answer correct?",
  "Is the explanation useful?",
  "Is the difficulty level correct?",
  "Is the question IELTS-style?",
  "Is the content original or properly licensed?",
  "Is the formatting correct?",
  "Is the question linked to required passage/audio/task?",
  "Is it ready for students?",
];

export type ContentReviewRecord = {
  content_id: string;
  status: ContentReviewStatus;
  auto_quality_score: number;
  final_quality_score: number | null;
  issue_flags: IssueFlag[];
  reviewer_id: string | null;
  reviewer_comments: string[];
  updated_at: string;
};

export function canPublishContent(record: ContentReviewRecord) {
  return record.status === "approved" && (record.final_quality_score ?? record.auto_quality_score) >= 80 && !record.issue_flags.some((flag) => ["Missing answer key", "Missing audio", "Suspected copyright issue"].includes(flag));
}

export function buildContentQaSummary() {
  const suitability = getIeltsSuitabilitySummary();
  const academicFilter = getAcademicIeltsFilterSummary();
  const publish = getQuestionPublishSummary();
  return {
    pending_review: publish.blocked,
    needs_revision: 0,
    approved: 0,
    published: publish.published,
    ielts_suitability_kept_for_review: suitability.keptForIeltsReview,
    ielts_suitability_needs_human_review: suitability.needsHumanReview,
    ielts_suitability_quarantined_non_ielts: suitability.quarantinedNonIelts,
    ielts_suitability_last_checked_at: suitability.generatedAt,
    academic_ielts_core: academicFilter.academicCore,
    academic_ielts_review: academicFilter.academicReview,
    academic_ielts_archived_not_academic: academicFilter.archivedNotAcademic,
    academic_ielts_last_checked_at: academicFilter.generatedAt,
    blocked_by_missing_answer_key: 0,
    blocked_by_missing_audio: publish.bySkill.listening?.blocked || 897000,
    blocked_by_review_status: publish.blocked,
    minimum_publish_score: 80,
  };
}
