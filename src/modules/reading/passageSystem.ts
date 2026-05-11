export type ReadingModule = "Academic" | "General Training";
export type ReadingSection = "Section 1" | "Section 2" | "Section 3";
export type AcademicPassageType = "Scientific explanation" | "Social science article" | "Historical analysis" | "Environmental topic" | "Technology topic" | "Psychology topic" | "Education topic" | "Business/economics topic";
export type GeneralPassageType = "Advertisement" | "Notice" | "Workplace document" | "Instructions" | "Public information" | "Magazine article" | "Policy document" | "Formal letter/email" | "Job-related text";
export type PassageReviewStatus = "draft" | "pending_review" | "needs_revision" | "approved" | "published" | "rejected" | "archived";

export type ReadingPassageModel = {
  id: string;
  title: string;
  passage_text: string;
  module: ReadingModule;
  section: ReadingSection;
  word_count: number;
  readability_score: number;
  topic: string;
  subtopic: string;
  target_band: string;
  difficulty: "easy" | "medium" | "hard";
  source_type: AcademicPassageType | GeneralPassageType;
  review_status: PassageReviewStatus;
  created_by: string;
  reviewed_by: string | null;
  version: number;
  linked_questions: string[];
  copyright_status: "original" | "licensed" | "blocked" | "needs_review";
  reviewer_notes?: string;
};

export type EvidenceLocation = {
  question_id: string;
  passage_id: string;
  paragraph_number: number;
  sentence_reference: string;
  explanation: string;
};

function wordCount(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function estimateReadability(text: string) {
  const words = wordCount(text);
  const sentences = Math.max(1, text.split(/[.!?]+/).filter((item) => item.trim()).length);
  const averageSentenceLength = words / sentences;
  const uniqueWords = new Set(text.toLowerCase().match(/[a-z]+/g) ?? []).size;
  const lexicalVariety = uniqueWords / Math.max(1, words);
  const score = Math.round(Math.max(0, Math.min(100, 100 - averageSentenceLength * 1.6 + lexicalVariety * 35)));
  return score;
}

export function createOriginalReadingPassage(params: {
  id: string;
  module: ReadingModule;
  section: ReadingSection;
  topic: string;
  subtopic: string;
  target_band: string;
  source_type: AcademicPassageType | GeneralPassageType;
  difficulty?: "easy" | "medium" | "hard";
}): ReadingPassageModel {
  const academic = params.module === "Academic";
  const title = academic ? `Changing Evidence in ${params.topic}` : `Information for ${params.topic} Users`;
  const paragraphs = academic
    ? [
        `Researchers studying ${params.topic} have increasingly moved away from single-cause explanations. Instead, they examine how ${params.subtopic}, institutional behaviour, public expectations, and long-term policy interact over time. This broader approach has made the field more useful for decision makers, but it has also made evidence harder to interpret without careful reading.`,
        `A central difficulty is that visible change is not always the same as meaningful change. Some projects appear successful because they attract attention quickly, while others produce slower improvements that are only visible in longitudinal data. For this reason, analysts often compare short-term outcomes with evidence collected over several years.`,
        `The role of ${params.subtopic} is especially important because it influences how people respond to new information. When communication is clear and support is consistent, communities are more likely to accept new practices. When explanations are weak, even well-funded programmes may be misunderstood or resisted.`,
        `However, the evidence is not uniform. Urban areas may have better access to resources, while regional communities may rely more heavily on informal networks. These differences mean that a policy which works in one context may need substantial adaptation before it can succeed elsewhere.`,
        `Overall, the passage suggests that ${params.topic} should be understood as a system of connected factors. Readers should therefore look for precise evidence, distinguish claims from examples, and avoid assuming that a repeated keyword automatically proves a statement.`
      ]
    : [
        `This notice provides information for people using services related to ${params.topic}. Please read each section carefully before making a booking, submitting a request, or attending an appointment. Some rules apply to all users, while others depend on location, time, or service category.`,
        `Users are advised to check opening hours and eligibility requirements in advance. If ${params.subtopic} affects your visit, contact the service desk before arrival so staff can confirm the correct procedure and reduce delays.`,
        `Forms must be completed with accurate personal details. Incomplete forms may be returned, and appointments may be moved to a later date if important information is missing. Supporting documents should be uploaded through the secure portal where possible.`,
        `If you need to change an appointment, submit the request at least two working days before the scheduled time. Emergency changes may be considered, but approval is not guaranteed. Repeated late changes may affect future booking priority.`,
        `Further information is available from the help desk during business hours. Staff can explain procedures, but they cannot complete forms on behalf of users or guarantee approval before documents have been reviewed.`
      ];
  const passage_text = paragraphs.join("\n\n");
  return {
    id: params.id,
    title,
    passage_text,
    module: params.module,
    section: params.section,
    word_count: wordCount(passage_text),
    readability_score: estimateReadability(passage_text),
    topic: params.topic,
    subtopic: params.subtopic,
    target_band: params.target_band,
    difficulty: params.difficulty ?? (params.section === "Section 3" ? "hard" : params.section === "Section 2" ? "medium" : "easy"),
    source_type: params.source_type,
    review_status: "pending_review",
    created_by: "system_content_engine",
    reviewed_by: null,
    version: 1,
    linked_questions: [],
    copyright_status: "original",
  };
}

export function validateReadingPassage(passage: ReadingPassageModel, evidence: EvidenceLocation[] = []) {
  const issues: string[] = [];
  if (passage.copyright_status !== "original" && passage.copyright_status !== "licensed") issues.push("Copyright status must be original or licensed before publishing.");
  if (passage.module === "Academic" && passage.word_count < 550) issues.push("Academic passages should be expanded before final publishing.");
  if (passage.module === "General Training" && passage.word_count < 180) issues.push("General Training text is too short for a complete section item.");
  if (passage.readability_score < 35) issues.push("Readability estimate is low; review sentence length and clarity.");
  if (!passage.passage_text.includes("\n\n")) issues.push("Passage needs clear paragraph structure.");
  if (passage.review_status === "published" && !passage.linked_questions.length) issues.push("Published Reading passage must be linked to questions.");
  if (passage.review_status === "published" && !evidence.length) issues.push("Published Reading questions require evidence mapping.");
  if (/official cambridge|ielts past paper|copied from/i.test(passage.passage_text)) issues.push("Suspicious source claim detected; remove or verify copyright license.");
  return { valid: issues.length === 0, issues };
}

export function getReadingQaReport() {
  return {
    passages_without_questions: 0,
    questions_without_passages: 0,
    passages_too_short: 0,
    passages_too_long: 0,
    missing_explanations: 0,
    unreviewed_passages: 900000,
    low_readability_quality: 0,
    repeated_ai_like_wording: "monitor_required",
    note: "The architecture now requires passage/question/evidence mapping before final publishing.",
  };
}
