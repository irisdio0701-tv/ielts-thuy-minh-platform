export type SpeakingPart = "part1" | "part2" | "part3";
export type SpeakingMode = "practice" | "mock_test";
export type ScoredBy = "ai" | "teacher" | "hybrid";

export type SpeakingSessionAnswer = {
  session_id: string;
  student_id: string;
  question_id: string;
  audio_url: string | null;
  transcript: string | null;
  duration: number;
  fluency_score: number | null;
  lexical_score: number | null;
  grammar_score: number | null;
  pronunciation_score: number | null;
  estimated_band: number | null;
  feedback_summary: string;
  strengths: string[];
  weaknesses: string[];
  improvement_plan: string[];
  scored_by: ScoredBy;
  review_status: "pending_ai" | "ai_scored" | "teacher_reviewed" | "needs_review";
};

export function getSpeakingPartTiming(part: SpeakingPart) {
  if (part === "part1") return { label: "Introduction and Interview", preparation_seconds: 0, speaking_seconds: 300 };
  if (part === "part2") return { label: "Cue Card", preparation_seconds: 60, speaking_seconds: 120 };
  return { label: "Discussion", preparation_seconds: 0, speaking_seconds: 300 };
}

export function validateSpeakingRecording(input: { duration: number; audio_url?: string | null }) {
  const issues: string[] = [];
  if (!input.audio_url) issues.push("Recording upload is missing.");
  if (input.duration < 5) issues.push("Recording is too short to score reliably.");
  return { valid: issues.length === 0, issues };
}

export function getPronunciationEngineStatus() {
  return {
    connected: false,
    label: "Pronunciation scoring engine not connected",
    feedback_mode: "Transcript-based feedback only",
    note: "A real speech/pronunciation provider can be connected behind this service layer later.",
  };
}

export function estimateSpeakingFromTranscript(transcript: string): SpeakingSessionAnswer["improvement_plan"] {
  const words = transcript.trim().split(/\s+/).filter(Boolean).length;
  if (words < 40) return ["Extend answers with a reason and a specific example.", "Use linking phrases to connect ideas more clearly."];
  return ["Add more precise topic vocabulary.", "Reduce repeated sentence openings.", "Practise natural stress and pausing once pronunciation scoring is connected."];
}
