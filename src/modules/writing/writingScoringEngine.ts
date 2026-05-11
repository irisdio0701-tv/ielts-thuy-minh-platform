import { average, clampBand, roundToNearestHalfBand } from "@/modules/scoring/bandMath";

export type WritingTaskType = "academic_task_1" | "general_task_1" | "task_2";

export type WritingCriterionScores = {
  taskResponseOrAchievement: number;
  coherenceAndCohesion: number;
  lexicalResource: number;
  grammaticalRangeAndAccuracy: number;
};

const cohesiveDevices = [
  "however",
  "therefore",
  "moreover",
  "furthermore",
  "in contrast",
  "as a result",
  "consequently",
  "although",
  "while",
  "whereas",
  "overall",
  "in conclusion",
];

const academicLexis = [
  "significant",
  "sustainable",
  "evidence",
  "trend",
  "proportion",
  "policy",
  "impact",
  "indicate",
  "illustrate",
  "whereas",
  "substantial",
  "approximately",
  "corresponding",
  "notable",
  "beneficial",
  "consequence",
];

const grammarRules = [
  { pattern: /\bpeople is\b/gi, original: "people is", suggestion: "people are", issueType: "subject_verb_agreement" },
  { pattern: /\bmore better\b/gi, original: "more better", suggestion: "better", issueType: "comparative" },
  { pattern: /\ba important\b/gi, original: "a important", suggestion: "an important", issueType: "article" },
  { pattern: /\bthe society\b/gi, original: "the society", suggestion: "society", issueType: "article_use" },
  { pattern: /\bnowadays,? people\b/gi, original: "nowadays people", suggestion: "many people today", issueType: "memorised_phrase" },
  { pattern: /\binformations\b/gi, original: "informations", suggestion: "information", issueType: "uncountable_noun" },
];

function words(value: string) {
  return value.trim().split(/\s+/).filter(Boolean);
}

function uniqueRatio(tokens: string[]) {
  if (!tokens.length) return 0;
  return new Set(tokens.map((token) => token.toLowerCase().replace(/[^a-z]/g, "")).filter(Boolean)).size / tokens.length;
}

function promptKeywords(prompt: string) {
  const stop = new Set(["should", "would", "could", "there", "their", "about", "which", "write", "essay", "letter", "chart", "table", "graph"]);
  return Array.from(
    new Set(
      prompt
        .toLowerCase()
        .split(/\W+/)
        .filter((word) => word.length >= 5 && !stop.has(word)),
    ),
  ).slice(0, 18);
}

function countMatches(text: string, values: string[]) {
  const lower = text.toLowerCase();
  return values.filter((value) => lower.includes(value)).length;
}

function sentenceCount(answer: string) {
  return answer.split(/[.!?]+/).map((item) => item.trim()).filter((item) => item.split(/\s+/).length >= 4).length;
}

function paragraphCount(answer: string) {
  return answer.split(/\n\s*\n/).map((item) => item.trim()).filter(Boolean).length;
}

function minimumWords(taskType: WritingTaskType) {
  return taskType === "task_2" ? 250 : 150;
}

export function calculateWritingTaskBand(scores: WritingCriterionScores) {
  return clampBand(average(Object.values(scores)));
}

export function calculateFullWritingBand(task1: WritingCriterionScores, task2: WritingCriterionScores) {
  const task1Band = calculateWritingTaskBand(task1);
  const task2Band = calculateWritingTaskBand(task2);
  return roundToNearestHalfBand((task1Band + task2Band * 2) / 3);
}

export function analyseWritingSubmission(taskType: WritingTaskType, prompt: string, answer: string) {
  const tokens = words(answer);
  const wordCount = tokens.length;
  const lower = answer.toLowerCase();
  const minWords = minimumWords(taskType);
  const keywords = promptKeywords(prompt);
  const keywordCoverage = keywords.length ? countMatches(answer, keywords) / keywords.length : 0;
  const offTopicRisk = keywordCoverage < 0.08 ? "high" : keywordCoverage < 0.2 ? "medium" : "low";
  const paragraphs = paragraphCount(answer);
  const sentences = sentenceCount(answer);
  const cohesiveCount = countMatches(answer, cohesiveDevices);
  const academicLexisCount = countMatches(answer, academicLexis);
  const lexicalDiversity = uniqueRatio(tokens);
  const grammarIssues = grammarRules
    .map((rule) => ({ ...rule, matches: answer.match(rule.pattern) || [] }))
    .filter((rule) => rule.matches.length > 0);
  const complexSentenceSignals = (answer.match(/\b(although|whereas|while|because|which|that|who|if|unless|despite)\b/gi) || []).length;
  const underLength = wordCount < minWords;
  const severelyShort = wordCount < Math.max(80, minWords * 0.45);
  const copiedPromptRisk = keywords.length > 0 && keywordCoverage > 0.8 && wordCount < minWords + 30 ? "medium" : "low";

  let task = 6.5;
  if (offTopicRisk === "medium") task -= 0.75;
  if (offTopicRisk === "high") task -= 1.75;
  if (underLength) task -= 0.75;
  if (severelyShort) task -= 1.25;
  if (taskType !== "task_2" && /\boverall\b/i.test(answer)) task += 0.25;
  if (taskType === "task_2" && /\b(my opinion|i believe|this essay|in conclusion)\b/i.test(answer)) task += 0.25;

  let coherence = 5.5;
  if (paragraphs >= (taskType === "task_2" ? 4 : 3)) coherence += 0.75;
  if (cohesiveCount >= 3) coherence += 0.5;
  if (sentences >= 8) coherence += 0.25;
  if (paragraphs <= 1 && wordCount > 120) coherence -= 1;

  let lexical = 5.5;
  if (lexicalDiversity > 0.45) lexical += 0.5;
  if (lexicalDiversity > 0.55) lexical += 0.5;
  if (academicLexisCount >= 3) lexical += 0.5;
  if (academicLexisCount >= 6) lexical += 0.5;
  if (wordCount < 90) lexical -= 0.75;

  let grammar = 6;
  grammar += Math.min(complexSentenceSignals * 0.08, 0.75);
  grammar -= Math.min(grammarIssues.reduce((sum, issue) => sum + issue.matches.length, 0) * 0.35, 1.75);
  if (sentences < 5) grammar -= 0.75;

  const scores: WritingCriterionScores = {
    taskResponseOrAchievement: clampBand(task),
    coherenceAndCohesion: clampBand(coherence),
    lexicalResource: clampBand(lexical),
    grammaticalRangeAndAccuracy: clampBand(grammar),
  };

  return {
    disclaimer: "Estimated IELTS-style Writing Band for practice only. Teacher review remains the production reference for high-stakes scoring.",
    taskType,
    officialCriteria: [
      taskType === "task_2" ? "Task Response" : "Task Achievement",
      "Coherence and Cohesion",
      "Lexical Resource",
      "Grammatical Range and Accuracy",
    ],
    feedbackOrder: [
      "Task response/task achievement",
      "Structure and progression",
      "Academic vocabulary",
      "Grammar range and accuracy",
      "IELTS criteria scores",
      "Estimated band",
    ],
    wordCount,
    minimumWordCount: minWords,
    underLength,
    offTopicRisk,
    copiedPromptRisk,
    paragraphCount: paragraphs,
    sentenceCount: sentences,
    lexicalDiversity: Math.round(lexicalDiversity * 100) / 100,
    criterionScores: scores,
    estimatedBand: calculateWritingTaskBand(scores),
    criterionFeedback: {
      taskResponseOrAchievement:
        offTopicRisk === "low"
          ? "The response appears connected to the prompt and has enough task focus for a practice estimate."
          : "The response needs clearer coverage of the prompt before it can score reliably.",
      coherenceAndCohesion:
        paragraphs >= 3 ? "Paragraphing is visible; improve logical progression with clearer topic sentences." : "Use clear paragraphing and progression.",
      lexicalResource:
        academicLexisCount >= 3 ? "Some academic vocabulary is present; keep collocations precise." : "Use more precise academic vocabulary and topic collocations.",
      grammaticalRangeAndAccuracy:
        grammarIssues.length ? "Some repeated grammar issues reduce accuracy." : "No major simple-pattern grammar errors were detected by the deterministic checker.",
    },
    grammarFeedback: grammarIssues.map((issue) => ({
      originalText: issue.original,
      issueType: issue.issueType,
      severity: issue.issueType === "memorised_phrase" ? "low" : "medium",
      suggestion: issue.suggestion,
      explanationEn: "This issue may reduce Grammatical Range and Accuracy.",
      explanationVi: "This grammar issue can lower Grammatical Range and Accuracy.",
      criterionImpact: "GRA",
    })),
    vocabularyFeedback:
      academicLexisCount >= 6
        ? "Vocabulary range is developing well; focus on precision and natural collocation."
        : "Add topic-specific academic collocations rather than memorised high-level phrases.",
    contentRelevanceFeedback:
      offTopicRisk === "low" ? "The answer is sufficiently related to the prompt for automated practice feedback." : "The answer may not cover enough of the prompt.",
    structureFeedback:
      taskType === "task_2"
        ? "Use an introduction, two focused body paragraphs, and a concise conclusion."
        : "Use an overview and logically grouped key features/details.",
    warnings: [
      underLength ? `Under IELTS expectations: ${wordCount}/${minWords} words.` : "",
      copiedPromptRisk !== "low" ? "Possible prompt-copying risk; add more original development." : "",
      offTopicRisk !== "low" ? "Potential off-topic risk; check the task focus." : "",
    ].filter(Boolean),
    improvedVersionNote: "AI can draft an improved version, but teacher review should remain available for production scoring.",
  };
}
