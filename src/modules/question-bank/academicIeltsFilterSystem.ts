import type { IELTSQuestion, QuestionSkill } from "@/modules/question-bank/ieltsQuestionBank";

export type AcademicIeltsDecision = "academic_ielts_core" | "academic_ielts_review" | "archive_not_academic_ielts";

export type AcademicIeltsFilterIssue = {
  severity: "info" | "warning" | "blocking";
  code: string;
  message: string;
};

export type AcademicIeltsFilterAudit = {
  questionId: string;
  skill: QuestionSkill;
  level: string;
  type: string;
  topic: string;
  decision: AcademicIeltsDecision;
  score: number;
  issues: AcademicIeltsFilterIssue[];
};

export type AcademicIeltsFilterReport = {
  generatedAt: string;
  policyName: "ACADEMIC_IELTS_ONLY_HIGH_ACADEMIC_STANDARD";
  auditedConcreteQuestions: number;
  virtualUniverseQuestions: number;
  concreteAcademicCore: number;
  concreteAcademicReview: number;
  concreteArchivedNotAcademic: number;
  virtualAcademicCore: number;
  virtualAcademicReview: number;
  virtualArchivedNotAcademic: number;
  bySkill: Record<string, { audited: number; academicCore: number; academicReview: number; archived: number }>;
  byLevel: Record<string, { audited: number; academicCore: number; academicReview: number; archived: number }>;
  archivedIds: string[];
  sampleIssues: AcademicIeltsFilterAudit[];
  audioDeleted: 0;
  policy: string;
};

const academicWritingTypes = new Set([
  "academic_task1_line_graph",
  "academic_task1_bar_chart",
  "academic_task1_table",
  "academic_task1_process",
  "academic_task1_map",
  "task2_agree_disagree",
  "task2_discussion",
  "task2_advantage_disadvantage",
  "task2_problem_solution",
  "task2_two_part_question",
]);

const generalTrainingOnlyTypes = new Set([
  "gt_task1_formal_letter",
  "gt_task1_semi_formal_letter",
  "gt_task1_informal_letter",
]);

const academicTopicMarkers = [
  "education",
  "technology",
  "environment",
  "health",
  "urban development",
  "transport",
  "globalisation",
  "science",
  "government policy",
  "energy",
  "agriculture",
  "language learning",
  "migration",
  "public libraries",
  "climate",
  "digital",
  "wildlife",
  "housing",
  "public health",
  "renewable",
  "university",
  "research",
  "policy",
  "biodiversity",
  "economics",
  "trade",
  "psychology",
  "business",
  "planning",
  "culture",
  "media",
];

const nonAcademicMarkers = [
  "dear sir",
  "write a letter",
  "your friend",
  "lost item",
  "complain to the manager",
  "informal letter",
  "semi-formal letter",
  "formal letter",
  "pte",
  "toefl",
  "toeic",
];

function wordCount(value?: string) {
  return (value || "").trim().split(/\s+/).filter(Boolean).length;
}

function bundle(question: IELTSQuestion) {
  return [
    question.type,
    question.typeLabel,
    question.topic,
    question.subtopic,
    question.question,
    question.passageTitle,
    question.passage,
    question.audioScript,
    question.answer,
    question.explanation,
    question.blueprint,
    question.rubric,
  ]
    .filter(Boolean)
    .join("\n")
    .toLowerCase();
}

function addIssue(issues: AcademicIeltsFilterIssue[], severity: AcademicIeltsFilterIssue["severity"], code: string, message: string) {
  issues.push({ severity, code, message });
}

function hasAcademicTopic(question: IELTSQuestion) {
  const value = `${question.topic} ${question.subtopic} ${question.question}`.toLowerCase();
  return academicTopicMarkers.some((marker) => value.includes(marker));
}

export function auditQuestionForAcademicIelts(question: IELTSQuestion): AcademicIeltsFilterAudit {
  const issues: AcademicIeltsFilterIssue[] = [];
  const text = bundle(question);

  for (const marker of nonAcademicMarkers) {
    if (text.includes(marker)) {
      addIssue(issues, "blocking", "non_academic_marker", `Detected non-academic or non-IELTS marker: ${marker}.`);
    }
  }

  if (question.skill === "writing") {
    if (generalTrainingOnlyTypes.has(question.type)) {
      addIssue(issues, "blocking", "general_training_letter", "General Training Task 1 letters are archived from the Academic IELTS-only bank.");
    }
    if (!academicWritingTypes.has(question.type)) {
      addIssue(issues, "blocking", "non_academic_writing_type", `Writing type ${question.type} is not part of the Academic IELTS-only publish bank.`);
    }
    if (!/task|response|achievement/i.test(question.rubric) || !/lexical/i.test(question.rubric) || !/grammatical/i.test(question.rubric)) {
      addIssue(issues, "warning", "academic_writing_rubric_review", "Writing rubric should explicitly reference IELTS academic criteria.");
    }
  }

  if (question.skill === "reading") {
    if (!question.passage || wordCount(question.passage) < 180) {
      addIssue(issues, "warning", "academic_reading_passage_depth", "Academic Reading passage should be long and structured enough for evidence-based practice.");
    }
    if (!hasAcademicTopic(question)) {
      addIssue(issues, "warning", "academic_topic_review", "Reading topic should be reviewed for academic register and source-like style.");
    }
  }

  if (question.skill === "listening") {
    if (!question.answer) addIssue(issues, "blocking", "missing_listening_answer", "Listening requires an answer key.");
    if (!question.audioScript || wordCount(question.audioScript) < 45) {
      addIssue(issues, "warning", "listening_transcript_depth", "Listening transcript should be complete enough for academic QA.");
    }
  }

  if (question.skill === "speaking") {
    if (!["part1", "part2", "part3"].includes(question.type)) {
      addIssue(issues, "blocking", "invalid_speaking_part", "Speaking must be IELTS Part 1, Part 2, or Part 3.");
    }
    if (question.type === "part3" && wordCount(question.question) < 8) {
      addIssue(issues, "warning", "part3_academic_depth", "Part 3 should invite abstract or analytical discussion.");
    }
  }

  if (!question.question || wordCount(question.question) < 5) {
    addIssue(issues, "blocking", "weak_prompt", "Prompt is too short for Academic IELTS practice.");
  }

  if (!question.answer) addIssue(issues, "blocking", "missing_answer", "Question is missing an answer/model answer.");
  if (!question.explanation || wordCount(question.explanation) < 5) addIssue(issues, "warning", "weak_explanation", "Explanation should be strengthened for academic practice.");

  const blocking = issues.filter((issue) => issue.severity === "blocking").length;
  const warnings = issues.filter((issue) => issue.severity === "warning").length;
  const score = Math.max(0, 100 - blocking * 50 - warnings * 8);
  const decision: AcademicIeltsDecision = blocking ? "archive_not_academic_ielts" : warnings ? "academic_ielts_review" : "academic_ielts_core";

  return {
    questionId: question.id,
    skill: question.skill,
    level: question.level,
    type: question.type,
    topic: question.topic,
    decision,
    score,
    issues,
  };
}

export function getAcademicIeltsReportPath() {
  const path = require("path") as typeof import("path");
  return path.join(process.cwd(), "data", "question-bank", "academic-ielts-filter-report.json");
}

export function readAcademicIeltsFilterReport(): AcademicIeltsFilterReport | null {
  if (typeof window !== "undefined") return null;
  try {
    const fs = require("fs") as typeof import("fs");
    const reportPath = getAcademicIeltsReportPath();
    if (!fs.existsSync(reportPath)) return null;
    return JSON.parse(fs.readFileSync(reportPath, "utf8")) as AcademicIeltsFilterReport;
  } catch {
    return null;
  }
}

export function getAcademicIeltsFilterSummary() {
  const report = readAcademicIeltsFilterReport();
  if (!report) {
    return {
      generatedAt: null,
      academicCore: 0,
      academicReview: 0,
      archivedNotAcademic: 0,
      audioDeleted: 0,
      policy: "Run npm.cmd run audit:academic-ielts to create the Academic IELTS-only filter.",
    };
  }
  return {
    generatedAt: report.generatedAt,
    academicCore: report.virtualAcademicCore,
    academicReview: report.virtualAcademicReview,
    archivedNotAcademic: report.virtualArchivedNotAcademic,
    audioDeleted: report.audioDeleted,
    policy: report.policy,
  };
}
