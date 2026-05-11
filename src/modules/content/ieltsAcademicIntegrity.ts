import type { IELTSQuestion } from "@/modules/question-bank/ieltsQuestionBank";

const OFFICIAL_OR_COPYRIGHT_RISK = [
  /official\s+ielts/iu,
  /cambridge\s+ielts/iu,
  /source:\s*cambridge/iu,
  /taken\s+from\s+ielts\.org/iu,
  /ielts\.org\s+reading\s+samples/iu,
  /past\s+paper/iu,
];

const WEAK_SOURCE_MARKERS = [
  /title[-\s]derived/iu,
  /metadata\s+only/iu,
  /placeholder/iu,
  /sample\s+question\s+without\s+source/iu,
  /openai\s+was\s+unavailable/iu,
  /current\s+quota/iu,
];

export const IELTS_ACADEMIC_STRUCTURE_GUARD = {
  listening: {
    parts: 4,
    questions: 40,
    notes: [
      "Four parts, ten questions per part.",
      "Answers must follow the same order as the recording.",
      "Transcript, timestamp evidence, and verified answer key are required before publishing.",
    ],
  },
  reading: {
    passages: 3,
    questions: 40,
    minutes: 60,
    notes: [
      "Three passages for non-specialist academic readers.",
      "Question answers must be traceable to paragraph/sentence evidence.",
      "TFNG and YNNG require strict contradiction/not-given logic.",
    ],
  },
  writing: {
    tasks: 2,
    minutes: 60,
    notes: [
      "Task 1 requires at least 150 words and about 20 minutes.",
      "Task 2 requires at least 250 words and about 40 minutes.",
      "Rubrics must include IELTS writing criteria before publishing.",
    ],
  },
  speaking: {
    parts: 3,
    minutes: "11-14",
    notes: [
      "Part 1 interview, Part 2 long turn cue card, Part 3 abstract discussion.",
      "Rubrics must include Fluency and Coherence, Lexical Resource, Grammar, and Pronunciation.",
    ],
  },
} as const;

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

function combinedTrace(item: IELTSQuestion) {
  return [
    item.id,
    item.question,
    item.passageTitle,
    item.passage,
    item.audioScript,
    item.answer,
    item.alternatives,
    item.explanation,
    item.blueprint,
    item.sourcePack,
    item.status,
  ].map(asText).filter(Boolean).join("\n");
}

function hasPattern(value: string, patterns: RegExp[]) {
  return patterns.some((pattern) => pattern.test(value));
}

function hasObjectiveEvidence(item: IELTSQuestion) {
  const evidenceText = `${asText(item.blueprint)} ${asText(item.explanation)} ${asText(item.audioScript)}`;
  if (item.skill === "reading") {
    return /paragraph|passage|evidence|highlight|sentence|section|line/iu.test(evidenceText);
  }
  if (item.skill === "listening") {
    return /timestamp|transcript|recording|speaker|audio|heard|evidence|at\s+\d/iu.test(evidenceText);
  }
  return true;
}

function isGeneratedWithoutHumanGate(item: IELTSQuestion) {
  const trace = combinedTrace(item).toLowerCase();
  return /ai_generated|generated|synthetic|auto_audited|auto-audited|codex-original/iu.test(trace)
    && !/teacher_verified|admin_approved|published/iu.test(trace);
}

export function validateAcademicIntegrity(item: IELTSQuestion) {
  const blockingReasons: string[] = [];
  const warnings: string[] = [];
  const trace = combinedTrace(item);

  if (!asText(item.sourcePack).trim()) {
    blockingReasons.push("Source trace is missing; content cannot be published without an approved platform source.");
  }

  if (hasPattern(trace, WEAK_SOURCE_MARKERS)) {
    blockingReasons.push("Source trace is weak or metadata-only; this item needs human reconstruction from real approved assets.");
  }

  if (hasPattern(trace, OFFICIAL_OR_COPYRIGHT_RISK)) {
    blockingReasons.push("Potential official/copyright source claim detected; block until legal/source review confirms permission.");
  }

  if ((item.skill === "reading" || item.skill === "listening") && !hasObjectiveEvidence(item)) {
    blockingReasons.push("Objective answer evidence is missing; Reading/Listening answers need paragraph or transcript evidence.");
  }

  if (isGeneratedWithoutHumanGate(item)) {
    warnings.push("Generated or auto-audited content must remain in review until teacher/admin approval is recorded.");
  }

  if (/official\s+question|real\s+ielts\s+question/iu.test(trace)) {
    blockingReasons.push("Unsafe branding claim detected; use IELTS Academic-style practice wording instead of official-question wording.");
  }

  return {
    blockingReasons: Array.from(new Set(blockingReasons)),
    warnings: Array.from(new Set(warnings)),
  };
}
