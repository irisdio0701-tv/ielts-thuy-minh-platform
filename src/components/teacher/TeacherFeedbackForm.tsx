"use client";

import { useState } from "react";

type Props = {
  submissionId: string;
  submissionType: "writing" | "speaking";
};

export function TeacherFeedbackForm({ submissionId, submissionType }: Props) {
  const [feedbackText, setFeedbackText] = useState("");
  const [visibleToStudent, setVisibleToStudent] = useState(true);
  const [scores, setScores] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const criteria = submissionType === "writing"
    ? [
        ["taskResponseOrAchievement", "Task Achievement / Task Response"],
        ["coherenceCohesion", "Coherence and Cohesion"],
        ["lexicalResource", "Lexical Resource"],
        ["grammar", "Grammatical Range and Accuracy"],
      ]
    : [
        ["fluencyCoherence", "Fluency and Coherence"],
        ["lexicalResource", "Lexical Resource"],
        ["grammar", "Grammatical Range and Accuracy"],
        ["pronunciation", "Pronunciation"],
      ];

  async function submit() {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/teacher/review-tasks/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionId, submissionType, feedbackText, visibleToStudent, scoreOverride: scores }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || payload?.ok === false) {
        setError(payload?.error?.message || "Teacher feedback could not be saved.");
        return;
      }
      setMessage(visibleToStudent ? "Feedback saved and released to the learner." : "Feedback saved as teacher-only draft.");
      window.setTimeout(() => window.location.reload(), 650);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Teacher feedback could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="teacher-feedback-form">
      <label>
        Teacher feedback
        <textarea
          value={feedbackText}
          onChange={(event) => setFeedbackText(event.target.value)}
          placeholder={`Write criterion-specific ${submissionType} feedback for the learner.`}
        />
      </label>
      <div className="grid grid-2">
        <label>
          Overall practice band
          <input
            inputMode="decimal"
            max="9"
            min="0"
            onChange={(event) => setScores((current) => ({ ...current, overallBand: event.target.value }))}
            placeholder="e.g. 6.5"
            step="0.5"
            type="number"
            value={scores.overallBand ?? ""}
          />
        </label>
        {criteria.map(([key, label]) => (
          <label key={key}>
            {label}
            <input
              inputMode="decimal"
              max="9"
              min="0"
              onChange={(event) => setScores((current) => ({ ...current, [key]: event.target.value }))}
              placeholder="0-9"
              step="0.5"
              type="number"
              value={scores[key] ?? ""}
            />
          </label>
        ))}
      </div>
      <p className="muted">
        Scores are teacher practice feedback for IELTS-style preparation, not an official IELTS score.
        Leave score fields blank if you only want to release comments.
      </p>
      <label className="inline-check">
        <input checked={visibleToStudent} onChange={(event) => setVisibleToStudent(event.target.checked)} type="checkbox" />
        Release feedback to learner after saving
      </label>
      <button className="button" disabled={busy || !feedbackText.trim()} onClick={submit} type="button">
        {busy ? "Saving..." : "Save and mark reviewed"}
      </button>
      {message ? <p className="success-text">{message}</p> : null}
      {error ? <p className="error-text">{error}</p> : null}
    </div>
  );
}
