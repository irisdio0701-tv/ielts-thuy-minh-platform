import type { IELTSQuestion } from "@/modules/question-bank/ieltsQuestionBank";

export type QuestionCompletenessIssue = {
  code: string;
  severity: "error" | "warning";
  message: string;
};

export type QuestionCompletenessItem = {
  questionId: string;
  skill: string;
  type: string;
  status: "READY" | "NEEDS_REVIEW" | "BLOCKED";
  issues: QuestionCompletenessIssue[];
};

export type QuestionCompletenessQaReport = {
  generatedAt: string;
  auditedConcreteQuestions: number;
  readyConcreteQuestions: number;
  needsReviewConcreteQuestions: number;
  blockedConcreteQuestions: number;
  issueCounts: Record<string, number>;
  bySkill: Record<string, { audited: number; ready: number; needsReview: number; blocked: number }>;
  sampleIssues: QuestionCompletenessItem[];
  outputPath: string;
  policy: string;
};

function wordCount(value?: string) {
  return (value || "").trim().split(/\s+/).filter(Boolean).length;
}

function looksTemplateListening(value?: string) {
  const text = (value || "").replace(/\s+/g, " ").trim();
  return /^You will hear Section \d of an IELTS Listening practice recording\./i.test(text) || text.includes("the correct answer is");
}

function hasSpeakerOrContext(value?: string) {
  const text = value || "";
  return /\b(Tutor|Student|Advisor|Lecturer|Guide|Professor|Interviewer|Receptionist|Organiser)\s*:/i.test(text) ||
    /\b(course|lecture|campus|library|museum|transport|survey|project|workshop|registration|research|community)\b/i.test(text);
}

function issue(code: string, severity: "error" | "warning", message: string): QuestionCompletenessIssue {
  return { code, severity, message };
}

export function auditQuestionCompleteness(
  question: IELTSQuestion,
  listeningAudioVerifiedIds = new Set<string>(),
  listeningScriptsByQuestionId = new Map<string, string>(),
): QuestionCompletenessItem {
  const issues: QuestionCompletenessIssue[] = [];

  if (!question.id) issues.push(issue("missing_id", "error", "Question ID is missing."));
  if (!question.skill) issues.push(issue("missing_skill", "error", "Question skill is missing."));
  if (!question.type) issues.push(issue("missing_type", "error", "Question type is missing."));
  if (wordCount(question.question) < 6) issues.push(issue("weak_prompt", "error", "Question prompt is too short or unclear."));
  if (!question.answer?.trim() && !question.alternatives?.length) issues.push(issue("missing_answer", "error", "Answer key is missing."));
  if (wordCount(question.explanation) < 8) issues.push(issue("weak_explanation", "warning", "Explanation is too short for student review."));
  if (!question.scoreRule?.trim()) issues.push(issue("missing_score_rule", "warning", "Scoring rule is missing."));

  if (question.skill === "reading") {
    if (wordCount(question.passage) < 250) issues.push(issue("missing_reading_passage", "error", "Reading question needs a sufficient passage."));
    if (!/paragraph|highlight|evidence|passage/i.test(`${question.blueprint} ${question.explanation}`)) {
      issues.push(issue("missing_reading_evidence", "warning", "Reading explanation should reference passage evidence."));
    }
  }

  if (question.skill === "listening") {
    const listeningScript = question.audioScript || listeningScriptsByQuestionId.get(question.id) || "";
    if (wordCount(listeningScript) < 120) issues.push(issue("missing_listening_script", "error", "Listening question needs a complete transcript/script."));
    if (looksTemplateListening(listeningScript)) issues.push(issue("template_listening_script", "error", "Listening script is template-like and must be regenerated."));
    if (!hasSpeakerOrContext(listeningScript)) issues.push(issue("weak_listening_context", "error", "Listening script needs realistic speaker/context structure."));
    if (!listeningAudioVerifiedIds.has(question.id)) issues.push(issue("unverified_listening_audio", "error", "Listening audio is not verified by content-quality QA."));
  }

  if (question.skill === "writing") {
    const minWords = question.type?.startsWith("task2") ? 250 : 150;
    if (wordCount(question.answer) < minWords) issues.push(issue("writing_model_too_short", "error", `Writing model answer must meet ${minWords} words.`));
    if (!/(Task|Coherence|Lexical|Grammatical|Achievement|Response)/i.test(question.rubric || "")) {
      issues.push(issue("missing_writing_rubric", "warning", "Writing rubric should reference the four IELTS criteria."));
    }
    if (/gt_task1/i.test(question.type)) issues.push(issue("general_training_not_academic", "error", "General Training letter tasks are blocked from Academic IELTS mode."));
  }

  if (question.skill === "speaking") {
    if (wordCount(question.answer) < 45) issues.push(issue("speaking_model_too_short", "warning", "Speaking model answer should be longer for useful band feedback."));
    if (!/(Fluency|Lexical|Grammatical|Pronunciation)/i.test(question.rubric || "")) {
      issues.push(issue("missing_speaking_rubric", "warning", "Speaking rubric should reference the four IELTS criteria."));
    }
  }

  const hasError = issues.some((item) => item.severity === "error");
  const status = hasError ? "BLOCKED" : issues.length ? "NEEDS_REVIEW" : "READY";
  return {
    questionId: question.id,
    skill: question.skill,
    type: question.type,
    status,
    issues,
  };
}

export function getQuestionCompletenessQaReportPath() {
  const path = require("path") as typeof import("path");
  return path.join(process.cwd(), "data", "question-bank", "question-completeness-qa-report.json");
}

export function readQuestionCompletenessQaReport(): QuestionCompletenessQaReport | null {
  if (typeof window !== "undefined") return null;
  try {
    const fs = require("fs") as typeof import("fs");
    const reportPath = getQuestionCompletenessQaReportPath();
    if (!fs.existsSync(reportPath)) return null;
    return JSON.parse(fs.readFileSync(reportPath, "utf8")) as QuestionCompletenessQaReport;
  } catch {
    return null;
  }
}
