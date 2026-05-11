import { average, clampBand, roundToNearestHalfBand } from "@/modules/scoring/bandMath";

export type CriterionScores = {
  fluencyAndCoherence: number | null;
  lexicalResource: number | null;
  grammaticalRangeAndAccuracy: number | null;
  pronunciation: number | null;
};

export type SpeakingAttempt = {
  attemptId: string;
  part: "part_1" | "part_2" | "part_3";
  questionText: string;
  transcript: string;
  durationSeconds?: number;
  audioQuality?: { usable: boolean; asrConfidence?: number; noiseLevel?: "low" | "medium" | "high" };
};

const fillers = /\b(um|uh|er|like|you know|well|actually|basically)\b/gi;
const weakGrammar = [/\bhe go\b/i, /\bshe go\b/i, /\bpeople is\b/i, /\bmore better\b/i, /\bi has\b/i, /\bthey was\b/i];
const discourseMarkers = ["firstly", "for example", "because", "however", "on the other hand", "as a result", "in my view", "compared with"];
const abstractSignals = ["society", "government", "individuals", "community", "education", "technology", "environment", "policy", "culture", "economy"];

function words(value: string) {
  return value.trim().split(/\s+/).filter(Boolean);
}

function uniqueRatio(tokens: string[]) {
  if (!tokens.length) return 0;
  return new Set(tokens.map((token) => token.toLowerCase().replace(/[^a-z]/g, "")).filter(Boolean)).size / tokens.length;
}

function expectedDuration(part: SpeakingAttempt["part"]) {
  if (part === "part_2") return { min: 75, ideal: 105 };
  return { min: 25, ideal: 55 };
}

function countIncluded(text: string, values: string[]) {
  const lower = text.toLowerCase();
  return values.filter((value) => lower.includes(value)).length;
}

export function averageSpeakingBand(scores: CriterionScores) {
  if (scores.pronunciation === null) return { estimatedBand: null, status: "audio_required" as const };
  const values = Object.values(scores);
  if (values.some((value) => value === null)) return { estimatedBand: null, status: "insufficient_data" as const };
  return { estimatedBand: roundToNearestHalfBand(average(values as number[])), status: "scored" as const };
}

export function scoreSpeakingAttempt(attempt: SpeakingAttempt, topicKeywords: string[]) {
  const tokenList = words(attempt.transcript);
  const minutes = Math.max((attempt.durationSeconds ?? 60) / 60, 0.25);
  const fillerCount = (attempt.transcript.match(fillers) ?? []).length;
  const wpm = tokenList.length / minutes;
  const lexicalDiversity = uniqueRatio(tokenList);
  const topicCoverage = topicKeywords.length
    ? topicKeywords.filter((keyword) => attempt.transcript.toLowerCase().includes(keyword.toLowerCase())).length / topicKeywords.length
    : 0;
  const durationRule = expectedDuration(attempt.part);
  const duration = attempt.durationSeconds ?? 0;
  const tooShort = tokenList.length < 20 || (duration > 0 && duration < durationRule.min);
  const discourseCount = countIncluded(attempt.transcript, discourseMarkers);
  const abstractCount = countIncluded(attempt.transcript, abstractSignals);
  const grammarErrors = weakGrammar.filter((pattern) => pattern.test(attempt.transcript)).length;

  let fluency = 6;
  if (wpm >= 110 && wpm <= 175) fluency += 0.5;
  if (discourseCount >= 2) fluency += 0.5;
  if (fillerCount / minutes > 6) fluency -= 1;
  if (wpm < 85 || wpm > 200) fluency -= 0.75;
  if (tooShort) fluency = Math.min(fluency, 5);

  let lexical = 5.5;
  if (lexicalDiversity > 0.48) lexical += 0.5;
  if (lexicalDiversity > 0.56) lexical += 0.5;
  if (topicCoverage > 0.25) lexical += 0.5;
  if (attempt.part === "part_3" && abstractCount >= 2) lexical += 0.5;
  if (tokenList.length < 25) lexical -= 0.75;

  let grammar = 6;
  grammar -= grammarErrors * 0.5;
  if (/\b(although|whereas|because|which|that|if|when|while)\b/i.test(attempt.transcript)) grammar += 0.5;
  if (tokenList.length < 25) grammar -= 0.75;

  const pronunciation = !attempt.audioQuality
    ? null
    : !attempt.audioQuality.usable
      ? null
      : clampBand((attempt.audioQuality.asrConfidence ?? 0.85) >= 0.9 ? 7 : attempt.audioQuality.noiseLevel === "high" ? 5.5 : 6.5);

  const criterionScores: CriterionScores = {
    fluencyAndCoherence: clampBand(fluency),
    lexicalResource: clampBand(lexical),
    grammaticalRangeAndAccuracy: clampBand(grammar),
    pronunciation,
  };
  const overall = averageSpeakingBand(criterionScores);

  return {
    disclaimer:
      "Estimated IELTS-style Speaking Band for practice only. Pronunciation requires usable audio and teacher review remains the production reference.",
    officialCriteria: ["Fluency and Coherence", "Lexical Resource", "Grammatical Range and Accuracy", "Pronunciation"],
    criterionScores,
    estimatedSpeakingBand: overall.estimatedBand,
    scoringStatus: overall.status,
    flags: {
      tooShort,
      lowTopicCoverage: topicKeywords.length > 0 && topicCoverage < 0.2,
      highFillerRate: fillerCount / minutes > 6,
      pronunciationRequiresAudio: pronunciation === null,
    },
    fluencyMetrics: {
      wordCount: tokenList.length,
      wordsPerMinute: Math.round(wpm),
      fillerPerMinute: Math.round((fillerCount / minutes) * 10) / 10,
      durationSeconds: attempt.durationSeconds ?? null,
    },
    criterionFeedback: {
      fluencyAndCoherence: tooShort
        ? "The answer is too short for reliable fluency evidence."
        : "Develop ideas with clear linking and fewer fillers.",
      lexicalResource:
        lexicalDiversity > 0.5 ? "Vocabulary range is reasonable; improve precision and topic collocations." : "Use a wider range of topic vocabulary.",
      grammaticalRangeAndAccuracy:
        grammarErrors > 0 ? "Some basic grammar patterns reduce accuracy." : "Add more complex sentence forms while keeping accuracy.",
      pronunciation:
        pronunciation === null ? "Pronunciation cannot be scored reliably without usable audio." : "Pronunciation estimate is based on audio usability and ASR confidence.",
    },
    pronunciationStatus: pronunciation === null ? "audio_required_or_poor" : "scored",
    timelineMarkers: [{ type: "pause", note: "Attach word timestamps when ASR is connected." }],
    bandUpgradePlan:
      "Extend answers, use topic vocabulary naturally, support ideas with examples, reduce fillers, and attach clear audio for pronunciation scoring.",
  };
}
