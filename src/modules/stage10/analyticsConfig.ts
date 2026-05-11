export const analyticsConfig = {
  dateRanges: ["7d", "30d", "90d", "all_time", "custom"],
  onTrackStatuses: ["on_track", "slightly_behind", "behind", "at_risk", "unknown"],
  contentQualityThresholds: { highErrorRate: 0.85, lowErrorRate: 0.05, minimumAttemptsForFlag: 50, unusualTimeMultiplier: 2 },
  insightCardTypes: ["weakness_increased", "weakness_improved", "study_plan_behind", "vocab_due", "skill_improved", "criterion_improved", "mock_milestone", "review_needed", "next_best_action"],
  scoreWording: "Estimated IELTS-style Band"
};
