import type { IELTSQuestion, QuestionSkill } from "@/modules/question-bank/ieltsQuestionBank";

export type IeltsSuitabilityDecision = "keep_for_ielts_review" | "needs_human_review" | "quarantine_non_ielts";

export type IeltsSuitabilityIssue = {
  severity: "info" | "warning" | "high" | "blocking";
  code: string;
  message: string;
};

export type IeltsSuitabilityAudit = {
  questionId: string;
  skill: QuestionSkill;
  type: string;
  decision: IeltsSuitabilityDecision;
  score: number;
  issues: IeltsSuitabilityIssue[];
};

export type IeltsSuitabilityReport = {
  generatedAt: string;
  auditedConcreteQuestions: number;
  virtualUniverseQuestions: number;
  keptForIeltsReview: number;
  needsHumanReview: number;
  quarantinedNonIelts: number;
  productionBlockedUntilTeacherReview: number;
  audioDeleted: 0;
  bySkill: Record<string, { audited: number; keep: number; needsReview: number; quarantine: number }>;
  byType: Record<string, { audited: number; keep: number; needsReview: number; quarantine: number }>;
  quarantineIds: string[];
  sampleIssues: IeltsSuitabilityAudit[];
  aiSampleReview?: {
    requested: number;
    completed: number;
    skippedReason?: string;
    results: Array<{
      questionId: string;
      verdict: string;
      confidence?: number;
      issues?: string[];
      note?: string;
    }>;
  };
  policy: string;
};

const allowedTypesBySkill: Record<QuestionSkill, Set<string>> = {
  reading: new Set([
    "multiple_choice",
    "true_false_not_given",
    "yes_no_not_given",
    "matching_headings",
    "matching_information",
    "matching_features",
    "matching_sentence_endings",
    "sentence_completion",
    "summary_completion",
    "note_completion",
    "table_completion",
    "flow_chart_completion",
    "diagram_label_completion",
    "short_answer",
  ]),
  listening: new Set([
    "form_completion",
    "note_completion",
    "multiple_choice",
    "multiple_choice_multiple",
    "matching",
    "matching_headings",
    "matching_information",
    "matching_features",
    "map_labelling",
    "map_labeling",
    "plan_labelling",
    "plan_labeling",
    "table_completion",
    "sentence_completion",
    "short_answer",
    "classification",
  ]),
  writing: new Set([
    "academic_task1_line_graph",
    "academic_task1_bar_chart",
    "academic_task1_table",
    "academic_task1_process",
    "academic_task1_map",
    "gt_task1_formal_letter",
    "gt_task1_semi_formal_letter",
    "gt_task1_informal_letter",
    "task2_agree_disagree",
    "task2_discussion",
    "task2_advantage_disadvantage",
    "task2_problem_solution",
    "task2_two_part_question",
  ]),
  speaking: new Set(["part1", "part2", "part3"]),
};

const copyrightedSourceMarkers = [
  "cambridge ielts",
  "official ielts",
  "taken from ielts.org",
  "source: cambridge",
  "source: official ielts",
  "british council original",
  "idp original",
];

const nonIeltsMarkers = [
  "pte summarize spoken text",
  "pte write from dictation",
  "pte repeat sentence",
  "duolingo english test",
  "toefl ibt",
  "toeic",
];

function wordCount(value?: string) {
  return (value || "").trim().split(/\s+/).filter(Boolean).length;
}

function paragraphCount(value?: string) {
  return (value || "").split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean).length;
}

function addIssue(issues: IeltsSuitabilityIssue[], severity: IeltsSuitabilityIssue["severity"], code: string, message: string) {
  issues.push({ severity, code, message });
}

function textBundle(question: IELTSQuestion) {
  return [
    question.id,
    question.skill,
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
    question.sourcePack,
  ]
    .filter(Boolean)
    .join("\n")
    .toLowerCase();
}

export function auditQuestionForIeltsSuitability(question: IELTSQuestion): IeltsSuitabilityAudit {
  const issues: IeltsSuitabilityIssue[] = [];
  const bundle = textBundle(question);

  if (!question.id || !question.skill || !question.type) {
    addIssue(issues, "blocking", "missing_identity", "Question is missing a stable IELTS platform identity.");
  }

  if (!allowedTypesBySkill[question.skill]?.has(question.type)) {
    addIssue(issues, "blocking", "unsupported_ielts_type", `Question type "${question.type}" is not currently accepted for IELTS ${question.skill}.`);
  }

  if (!question.question || wordCount(question.question) < 5) {
    addIssue(issues, "blocking", "weak_prompt", "Question prompt is missing or too short to be IELTS-suitable.");
  }

  if (!question.topic || !question.subtopic) {
    addIssue(issues, "high", "missing_topic_metadata", "IELTS topic and subtopic metadata are required for content QA.");
  }

  for (const marker of nonIeltsMarkers) {
    if (bundle.includes(marker)) {
      addIssue(issues, "blocking", "non_ielts_exam_marker", `Detected non-IELTS exam marker: ${marker}.`);
    }
  }

  for (const marker of copyrightedSourceMarkers) {
    if (bundle.includes(marker)) {
      addIssue(issues, "blocking", "copyright_risk_marker", `Detected unsafe official/copyright source marker: ${marker}.`);
    }
  }

  if (question.skill === "reading") {
    const paragraphs = paragraphCount(question.passage);
    if (!question.passage) {
      addIssue(issues, "blocking", "reading_missing_passage", "Reading questions require an original passage.");
    } else {
      if (paragraphs < 4) addIssue(issues, "high", "reading_passage_too_thin", "Reading passage has too few clear paragraphs for IELTS practice.");
      if (wordCount(question.passage) < 180) addIssue(issues, "warning", "reading_passage_short", "Reading passage is short for full IELTS, but may be acceptable as focused practice.");
    }
    if (!question.answer) addIssue(issues, "blocking", "reading_missing_answer", "Reading question is missing an answer key.");
    if (!question.explanation || wordCount(question.explanation) < 5) addIssue(issues, "high", "reading_weak_explanation", "Reading explanation is too short for IELTS review.");
  }

  if (question.skill === "listening") {
    if (!question.answer) addIssue(issues, "blocking", "listening_missing_answer", "Listening question is missing an answer key.");
    if (!question.audioScript || wordCount(question.audioScript) < 45) {
      addIssue(issues, "high", "listening_missing_transcript", "Listening item needs transcript evidence before production publishing.");
    }
    if (!question.explanation || wordCount(question.explanation) < 5) addIssue(issues, "warning", "listening_weak_explanation", "Listening explanation should explain distractors and answer evidence.");
  }

  if (question.skill === "writing") {
    const task1 = question.type.startsWith("academic_task1") || question.type.startsWith("gt_task1");
    const task2 = question.type.startsWith("task2");
    const minimum = task2 ? 250 : task1 ? 150 : 120;
    if (!task1 && !task2) addIssue(issues, "blocking", "writing_unknown_task", "Writing prompt must be IELTS Task 1 or Task 2.");
    if (!question.answer || wordCount(question.answer) < minimum) {
      addIssue(issues, "high", "writing_model_answer_short", `Writing model answer should be at least ${minimum} words.`);
    }
    if (!/task|response|achievement/i.test(question.rubric) || !/lexical/i.test(question.rubric) || !/grammatical/i.test(question.rubric)) {
      addIssue(issues, "high", "writing_rubric_incomplete", "Writing rubric must include IELTS criteria.");
    }
  }

  if (question.skill === "speaking") {
    if (!["part1", "part2", "part3"].includes(question.type)) {
      addIssue(issues, "blocking", "speaking_unknown_part", "Speaking question must map to Part 1, Part 2, or Part 3.");
    }
    if (!question.answer || wordCount(question.answer) < 35) {
      addIssue(issues, "high", "speaking_model_answer_short", "Speaking model response is too short for IELTS-style feedback.");
    }
    if (!/fluency/i.test(question.rubric) || !/pronunciation/i.test(question.rubric)) {
      addIssue(issues, "high", "speaking_rubric_incomplete", "Speaking rubric must include fluency and pronunciation criteria.");
    }
  }

  const blocking = issues.filter((issue) => issue.severity === "blocking").length;
  const high = issues.filter((issue) => issue.severity === "high").length;
  const warning = issues.filter((issue) => issue.severity === "warning").length;
  const score = Math.max(0, 100 - blocking * 45 - high * 18 - warning * 6);
  const decision: IeltsSuitabilityDecision = blocking ? "quarantine_non_ielts" : high ? "needs_human_review" : "keep_for_ielts_review";

  return {
    questionId: question.id,
    skill: question.skill,
    type: question.type,
    decision,
    score,
    issues,
  };
}

export function getIeltsSuitabilityReportPath() {
  const path = require("path") as typeof import("path");
  return path.join(process.cwd(), "data", "question-bank", "ielts-suitability-audit.json");
}

export function readIeltsSuitabilityReport(): IeltsSuitabilityReport | null {
  if (typeof window !== "undefined") return null;
  try {
    const fs = require("fs") as typeof import("fs");
    const reportPath = getIeltsSuitabilityReportPath();
    if (!fs.existsSync(reportPath)) return null;
    return JSON.parse(fs.readFileSync(reportPath, "utf8")) as IeltsSuitabilityReport;
  } catch {
    return null;
  }
}

export function getIeltsSuitabilitySummary() {
  const report = readIeltsSuitabilityReport();
  if (!report) {
    return {
      generatedAt: null,
      auditedConcreteQuestions: 0,
      virtualUniverseQuestions: 3600000,
      keptForIeltsReview: 0,
      needsHumanReview: 0,
      quarantinedNonIelts: 0,
      productionBlockedUntilTeacherReview: 3600000,
      audioDeleted: 0,
      aiSampleCompleted: 0,
      policy: "Run npm.cmd run audit:ielts-suitability to create the IELTS suitability report.",
    };
  }
  return {
    generatedAt: report.generatedAt,
    auditedConcreteQuestions: report.auditedConcreteQuestions,
    virtualUniverseQuestions: report.virtualUniverseQuestions,
    keptForIeltsReview: report.keptForIeltsReview,
    needsHumanReview: report.needsHumanReview,
    quarantinedNonIelts: report.quarantinedNonIelts,
    productionBlockedUntilTeacherReview: report.productionBlockedUntilTeacherReview,
    audioDeleted: report.audioDeleted,
    aiSampleCompleted: report.aiSampleReview?.completed ?? 0,
    policy: report.policy,
  };
}
