export type MockTestType = "academic_full" | "general_full" | "skill_only" | "reading_only" | "listening_only" | "writing_only" | "speaking_only" | "custom_teacher_created";
export type TestSessionStatus = "not_started" | "in_progress" | "submitted" | "scored" | "reviewed";

export type MockTestSectionConfig = {
  skill: "listening" | "reading" | "writing" | "speaking";
  title: string;
  time_limit_minutes: number;
  question_ids: string[];
};

export type TestSessionModel = {
  test_session_id: string;
  student_id: string;
  mock_test_id: string;
  started_at: string;
  submitted_at: string | null;
  status: TestSessionStatus;
  current_section: string;
  time_remaining: number;
  answers: Record<string, string>;
  score_report_id: string | null;
};

export function getDefaultMockSections(type: MockTestType): MockTestSectionConfig[] {
  const listening = { skill: "listening" as const, title: "Listening", time_limit_minutes: 30, question_ids: [] };
  const readingAcademic = { skill: "reading" as const, title: "Reading Academic", time_limit_minutes: 60, question_ids: [] };
  const readingGeneral = { skill: "reading" as const, title: "Reading General Training", time_limit_minutes: 60, question_ids: [] };
  const writingAcademic = { skill: "writing" as const, title: "Writing Academic Task 1 and Task 2", time_limit_minutes: 60, question_ids: [] };
  const writingGeneral = { skill: "writing" as const, title: "Writing General Task 1 and Task 2", time_limit_minutes: 60, question_ids: [] };
  const speaking = { skill: "speaking" as const, title: "Speaking Parts 1, 2, and 3", time_limit_minutes: 15, question_ids: [] };
  if (type === "academic_full") return [listening, readingAcademic, writingAcademic, speaking];
  if (type === "general_full") return [listening, readingGeneral, writingGeneral, speaking];
  if (type === "reading_only") return [readingAcademic];
  if (type === "listening_only") return [listening];
  if (type === "writing_only") return [writingAcademic];
  if (type === "speaking_only") return [speaking];
  return [];
}

export function rawScoreToEstimatedBand(skill: "reading" | "listening", rawScore: number) {
  const score = Math.max(0, Math.min(40, rawScore));
  if (score >= 39) return 9;
  if (score >= 37) return 8.5;
  if (score >= 35) return 8;
  if (score >= 32) return 7.5;
  if (score >= 30) return 7;
  if (score >= 26) return 6.5;
  if (score >= 23) return 6;
  if (score >= 18) return 5.5;
  if (score >= 16) return 5;
  return 4.5;
}

export function buildScoreReport(input: { listeningRaw?: number; readingRaw?: number; writingBand?: number; speakingBand?: number }) {
  const listening = input.listeningRaw === undefined ? null : rawScoreToEstimatedBand("listening", input.listeningRaw);
  const reading = input.readingRaw === undefined ? null : rawScoreToEstimatedBand("reading", input.readingRaw);
  const bands = [listening, reading, input.writingBand, input.speakingBand].filter((band): band is number => typeof band === "number");
  return {
    overall_estimated_band: bands.length ? Math.round((bands.reduce((sum, band) => sum + band, 0) / bands.length) * 2) / 2 : null,
    listening_band: listening,
    reading_band: reading,
    writing_band: input.writingBand ?? null,
    speaking_band: input.speakingBand ?? null,
    strengths: ["Completion workflow is available.", "Objective scoring can be calculated for Reading and Listening."],
    weaknesses: ["Writing and Speaking should be teacher reviewed before final band claims."],
    recommended_study_plan: ["Review incorrect answer explanations.", "Practise the weakest skill next.", "Schedule teacher feedback for productive skills."],
  };
}
