import { aggregateMistakeTags, calculateBandTrend, calculateOnTrackStatus, calculateStudyPlanAdherence, flagQuestionQuality, makeInsightCard, nextBestAction } from "./analyticsEngine";
export const studentAttempts = [
  { skill: "reading", estimatedBand: 5.5, accuracy: 0.58, createdAt: "2026-04-20", mistakeTags: ["reading_tfng_confusion", "reading_paraphrase_weakness"] },
  { skill: "reading", estimatedBand: 6, accuracy: 0.66, createdAt: "2026-04-28", mistakeTags: ["reading_tfng_confusion"] },
  { skill: "reading", estimatedBand: 6.5, accuracy: 0.74, createdAt: "2026-05-05", mistakeTags: ["reading_time_pressure"] },
  { skill: "listening", estimatedBand: 5.5, accuracy: 0.62, createdAt: "2026-04-23", mistakeTags: ["listening_spelling_error"] },
  { skill: "listening", estimatedBand: 6, accuracy: 0.7, createdAt: "2026-05-04", mistakeTags: ["listening_distractor_trap"] },
  { skill: "writing", estimatedBand: 5, accuracy: 0.5, createdAt: "2026-04-22", mistakeTags: ["writing_weak_task_response", "grammar_article_preposition_errors"] },
  { skill: "writing", estimatedBand: 5.5, accuracy: 0.55, createdAt: "2026-05-02", mistakeTags: ["writing_weak_task_response"] },
  { skill: "speaking", estimatedBand: 5.5, accuracy: 0.58, createdAt: "2026-04-27", mistakeTags: ["speaking_low_fluency"] },
  { skill: "speaking", estimatedBand: 6, accuracy: 0.64, createdAt: "2026-05-05", mistakeTags: ["speaking_weak_part2_structure"] }
];
export const skillTrends = ["reading", "listening", "writing", "speaking"].map((skill) => calculateBandTrend(studentAttempts, skill));
export const mistakeSummary = aggregateMistakeTags(studentAttempts);
export const studentSummary = { estimatedOverallBand: 6, targetBand: 7, bandGap: 1, daysUntilDeadline: 54, studyStreak: 6, weeklyPracticeMinutes: 185, questionsCompleted: 142, vocabMastered: 86, vocabDueForReview: 18, studyPlanAdherence: calculateStudyPlanAdherence(9, 12), onTrackStatus: calculateOnTrackStatus({ currentBand: 6, targetBand: 7, daysUntilDeadline: 54, studyPlanAdherence: calculateStudyPlanAdherence(9, 12), recentTrend: "up" }), nextBestAction: nextBestAction({ highestSeverityWeakness: "reading_tfng_confusion", dueVocabReviews: 18, wrongQuestionsDue: 6 }) };
export const insightCards = [
  makeInsightCard({ type: "weakness_improved", skill: "reading", evidence: "Reading estimated band moved from 5.5 to 6.5 across recent attempts, but T/F/NG still appears in mistakes.", recommendedAction: "Do the False vs Not Given lesson, then 10 T/F/NG questions.", severity: "medium" }),
  makeInsightCard({ type: "study_plan_behind", evidence: "You completed 9 of 12 planned tasks this week.", recommendedAction: "Complete two short review tasks today to catch up.", severity: "medium" }),
  makeInsightCard({ type: "vocab_due", skill: "vocab", evidence: "18 vocabulary items are due for SRS review.", recommendedAction: "Play Memory Palace SRS for 10 minutes.", severity: "low" }),
  makeInsightCard({ type: "criterion_improved", skill: "writing", evidence: "Writing Grammar moved from 5.0 to 5.5 in teacher-reviewed feedback.", recommendedAction: "Practise complex sentence control and article/preposition drills.", severity: "medium" })
];
export const readingAnalytics = { tfngAccuracy: 0.58, matchingHeadingsAccuracy: 0.62, completionAccuracy: 0.74, averageTimePerQuestion: 78, accuracyByTopic: [{ topic: "environment", accuracy: 0.72 }, { topic: "science", accuracy: 0.6 }], mistakeTags: mistakeSummary.filter((item) => item.tag.startsWith("reading")) };
export const listeningAnalytics = { spellingErrorRate: 0.18, pluralSingularErrorRate: 0.12, numberDateErrorRate: 0.1, distractorErrorRate: 0.22, transcriptReviewCount: 8, vocabCardsLearned: 34 };
export const writingAnalytics = { bandTrend: [5, 5.5], taskResponseAverage: 5.25, coherenceAverage: 5.5, lexicalAverage: 5.75, grammarAverage: 5.25, grammarErrorDensity: 0.16, teacherReviewedScoreTrend: [5.5], aiVsTeacherDifference: 0 };
export const speakingAnalytics = { bandTrend: [5.5, 6], fluencyAverage: 5.5, lexicalAverage: 6, grammarAverage: 6, pronunciationAverage: 6, speechRate: 112, pauseFrequency: 7, fillerFrequency: 4, teacherReviewedScoreTrend: [6], aiVsTeacherDifference: 0.5 };
export const vocabularyAnalytics = { vocabEntriesSeen: 140, vocabMastered: 86, vocabDueForReview: 18, vocabAccuracy: 0.78, collocationAccuracy: 0.66, wordFamilyAccuracy: 0.7, srsRetentionRate: 0.82, gameAccuracyByMode: [{ mode: "Context Quest", accuracy: 0.8 }, { mode: "Collocation Forge", accuracy: 0.66 }] };
export const contentAnalytics = [
  { contentId: "READ_Q_0001", skill: "reading", questionType: "true_false_not_given", attemptCount: 68, errorRate: 0.72, averageTimeSeconds: 85, topic: "environment", flags: flagQuestionQuality({ attemptCount: 68, errorRate: 0.72, averageTimeSeconds: 85, expectedTimeSeconds: 70, flagCount: 1 }) },
  { contentId: "READ_Q_DRAFT_0002", skill: "reading", questionType: "matching_headings", attemptCount: 0, errorRate: 0, averageTimeSeconds: 0, topic: "science", flags: ["draft_hidden_from_students"] },
  { contentId: "LIST_Q_0002", skill: "listening", questionType: "form_completion", attemptCount: 56, errorRate: 0.88, averageTimeSeconds: 48, topic: "services", flags: flagQuestionQuality({ attemptCount: 56, errorRate: 0.88, averageTimeSeconds: 48, expectedTimeSeconds: 35, flagCount: 0 }) }
];
export const teacherAnalytics = { pendingReviews: 2, completedReviews: 11, averageReviewTimeMinutes: 14, averageAiTeacherDifference: 0.25, assignedStudents: 18, atRiskStudents: [{ student: "Thùy Minh", reason: "Deadline soon and Writing gap remains 1.5 bands" }] };
export const adminAnalytics = { dailyActiveStudents: 42, weeklyActiveStudents: 180, monthlyActiveStudents: 410, placementTestsCompleted: 77, studyPlansGenerated: 63, practiceSessions: 1240, writingSubmissions: 96, speakingRecordings: 84, contentPendingReview: 12, teacherReviewBacklog: 2 };
export const reportExports = [{ reportType: "student_progress_html", scope: "student", format: "html", filePath: "exports/student_progress_demo.html" }, { reportType: "content_quality_csv", scope: "admin", format: "csv", filePath: "exports/content_quality_demo.csv" }, { reportType: "calibration_jsonl", scope: "admin", format: "jsonl", filePath: "exports/calibration_demo.jsonl" }];

