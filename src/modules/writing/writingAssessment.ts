export type WritingTaskType = "academic_task1_graph" | "academic_task1_chart" | "academic_task1_table" | "academic_task1_process" | "academic_task1_map" | "general_task1_letter" | "task2_essay";
export type WritingModule = "Academic" | "General Training";
export type WritingScoreSource = "ai" | "teacher" | "hybrid";

export type WritingTaskModel = {
  id: string;
  task_type: WritingTaskType;
  module: WritingModule;
  prompt: string;
  visual_url?: string | null;
  target_band: string;
  difficulty: "easy" | "medium" | "hard";
  time_limit: number;
  minimum_word_count: number;
  recommended_word_count: number;
  review_status: "draft" | "pending_review" | "approved" | "published" | "rejected" | "archived";
  source_type: "original" | "licensed" | "imported";
  created_by: string;
  reviewed_by: string | null;
};

export type WritingSubmissionAssessment = {
  task_response_score?: number;
  task_achievement_score?: number;
  coherence_cohesion_score: number;
  lexical_resource_score: number;
  grammar_score: number;
  estimated_band: number;
  feedback_summary: string;
  detailed_feedback: string[];
  sentence_level_feedback: string[];
  improvement_plan: string[];
  scored_by: WritingScoreSource;
  teacher_review_status: "not_reviewed" | "pending" | "reviewed";
};

export function countWords(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function validateWritingSubmission(task: WritingTaskModel, responseText: string) {
  const word_count = countWords(responseText);
  const issues: string[] = [];
  if (!responseText.trim()) issues.push("Writing submission cannot be empty.");
  if (word_count < task.minimum_word_count) issues.push(`Response is under the minimum word count of ${task.minimum_word_count}.`);
  if (task.module === "Academic" && task.task_type.startsWith("academic_task1") && !task.prompt.trim()) issues.push("Academic Task 1 requires a clear visual description prompt.");
  return { valid: issues.length === 0, issues, word_count };
}

export function estimateWritingBand(task: WritingTaskModel, responseText: string): WritingSubmissionAssessment {
  const { word_count } = validateWritingSubmission(task, responseText);
  const paragraphs = responseText.split(/\n\s*\n/).filter((paragraph) => paragraph.trim()).length;
  const lengthScore = word_count >= task.minimum_word_count ? 6.5 : 5.0;
  const structureScore = paragraphs >= 3 ? 6.5 : 5.5;
  const vocabularyScore = new Set(responseText.toLowerCase().match(/[a-z]+/g) ?? []).size > 80 ? 6.5 : 5.5;
  const grammarScore = responseText.split(/[.!?]/).filter(Boolean).length >= 8 ? 6.5 : 5.5;
  const estimated = Math.round(((lengthScore + structureScore + vocabularyScore + grammarScore) / 4) * 2) / 2;
  return {
    [task.task_type === "task2_essay" ? "task_response_score" : "task_achievement_score"]: lengthScore,
    coherence_cohesion_score: structureScore,
    lexical_resource_score: vocabularyScore,
    grammar_score: grammarScore,
    estimated_band: estimated,
    feedback_summary: "Estimated AI band score based on length, structure, vocabulary variety, and grammar-signal heuristics. Teacher review is recommended before final reporting.",
    detailed_feedback: ["Check whether every paragraph has a clear purpose.", "Use precise IELTS topic vocabulary without over-repetition.", "Support key claims with examples or clear comparisons."],
    sentence_level_feedback: [],
    improvement_plan: ["Revise paragraphing.", "Add one stronger example or comparison.", "Proofread articles, plurals, and verb forms."],
    scored_by: "ai",
    teacher_review_status: "not_reviewed",
  };
}

export const writingAiScoringPromptTemplate = `Return strict JSON only. Score the IELTS writing response using the relevant four IELTS criteria. Label output as an estimated AI band score unless a teacher has reviewed it. Include criterion scores, explanation, strengths, weaknesses, sentence-level feedback, and improvement plan.`;
