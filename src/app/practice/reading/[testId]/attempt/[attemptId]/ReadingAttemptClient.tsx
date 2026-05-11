"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ReadingReviewDTO } from "@/modules/reading/readingAttemptPersistence";
import type { SafeReadingAttempt } from "@/modules/reading/readingAttemptPack";

type Panel = "passage" | "questions" | "answers";

type PersistedAttempt = {
  id: string;
  status: string;
  startedAt: string;
  lastSavedAt: string | null;
  timeLimitSeconds: number;
  timeSpentSeconds: number;
  draftAnswers: Record<string, string>;
};

function formatTimer(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

function questionInputType(type: string) {
  if (type.includes("completion") || type.includes("short_answer")) return "text";
  return "choice";
}

export function ReadingAttemptClient({ attempt, persistedAttempt }: { attempt: SafeReadingAttempt; persistedAttempt: PersistedAttempt }) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, string>>(persistedAttempt.draftAnswers || {});
  const initialRemaining = Math.max(0, persistedAttempt.timeLimitSeconds - (persistedAttempt.timeSpentSeconds || 0));
  const [secondsRemaining, setSecondsRemaining] = useState(initialRemaining);
  const [activePanel, setActivePanel] = useState<Panel>("passage");
  const [submitting, setSubmitting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(persistedAttempt.lastSavedAt ? `Last saved: ${new Date(persistedAttempt.lastSavedAt).toLocaleString()}` : null);
  const [error, setError] = useState<string | null>(null);
  const [review, setReview] = useState<ReadingReviewDTO | null>(null);
  const elapsedSeconds = Math.max(0, persistedAttempt.timeLimitSeconds - secondsRemaining);
  const unanswered = useMemo(() => attempt.questions.filter((question) => !String(answers[String(question.number)] || "").trim()).length, [answers, attempt.questions]);

  useEffect(() => {
    if (review) return undefined;
    const timer = window.setInterval(() => setSecondsRemaining((current) => Math.max(0, current - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [review]);

  function setAnswer(number: number, value: string) {
    setAnswers((current) => ({ ...current, [String(number)]: value }));
  }

  async function saveDraft() {
    if (review) return;
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(`/api/practice/reading/attempts/${encodeURIComponent(persistedAttempt.id)}/draft`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers, timeSpentSeconds: elapsedSeconds }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.ok) throw new Error(payload?.error?.message || "Draft save failed.");
      setStatusMessage(`Saved ${payload.data.saved} answers at ${new Date(payload.data.lastSavedAt).toLocaleTimeString()}`);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Draft save failed.");
    } finally {
      setSaving(false);
    }
  }

  async function submitAttempt() {
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch(`/api/practice/reading/attempts/${encodeURIComponent(persistedAttempt.id)}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers, timeSpentSeconds: elapsedSeconds }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.ok) throw new Error(payload?.error?.message || "Reading submission failed.");
      setReview(payload.data as ReadingReviewDTO);
      setActivePanel("answers");
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Reading submission failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="reading-attempt-shell" aria-label="IELTS Academic Reading attempt">
      <header className="reading-attempt-header">
        <div><p className="kicker">IELTS Academic Reading attempt</p><h1>{attempt.test.title}</h1><p>{attempt.test.disclaimer}</p></div>
        <div className="reading-attempt-status">
          <strong>{formatTimer(secondsRemaining)}</strong>
          <span>{unanswered} unanswered</span>
          <button disabled={saving || Boolean(review)} onClick={saveDraft} type="button">{saving ? "Saving..." : "Save draft"}</button>
          <button disabled={submitting || Boolean(review)} onClick={submitAttempt} type="button">{submitting ? "Submitting..." : review ? "Submitted" : "Submit Reading"}</button>
        </div>
      </header>
      <div className="reading-mobile-tabs" role="tablist" aria-label="Reading attempt panels">
        {(["passage", "questions", "answers"] as Panel[]).map((panel) => <button className={activePanel === panel ? "active" : ""} key={panel} onClick={() => setActivePanel(panel)} type="button">{panel === "passage" ? "Passage" : panel === "questions" ? "Questions" : "Answer Sheet"}</button>)}
      </div>
      {statusMessage ? <p className="muted">{statusMessage}</p> : null}
      {error ? <p className="ielts-submit-warning">{error}</p> : null}
      <div className="reading-attempt-grid">
        <aside className={`reading-passage-panel ${activePanel === "passage" ? "mobile-active" : ""}`}>{attempt.passages.map((passage) => <article className="reading-passage-card" id={`passage-${passage.passageNumber}`} key={passage.id}><p className="kicker">Passage {passage.passageNumber}</p><h2>{passage.title}</h2>{passage.paragraphs.map((paragraph) => <p key={`${passage.id}-${paragraph.label}`}><strong>{paragraph.label}.</strong> {paragraph.text}</p>)}</article>)}</aside>
        <main className={`reading-question-panel ${activePanel === "questions" ? "mobile-active" : ""}`}>{attempt.passages.map((passage) => { const questions = attempt.questions.filter((question) => question.passageNumber === passage.passageNumber); return <section className="reading-question-group" key={`questions-${passage.id}`}><div className="reading-question-group-head"><p className="kicker">Questions {questions[0]?.number}-{questions[questions.length - 1]?.number}</p><h2>{passage.title}</h2></div>{questions.map((question) => <article className="reading-question-card" id={`question-${question.number}`} key={question.id}><div className="reading-question-number">{question.number}</div><div><p className="sheet-label">{question.questionTypeLabel}</p><p className="reading-instruction">{question.instruction}</p><p>{question.prompt}</p>{question.options && questionInputType(question.questionType) === "choice" ? <div className="reading-option-grid">{question.options.map((option) => <label key={`${question.id}-${option.value}`}><input checked={answers[String(question.number)] === option.value} name={`reading-${question.number}`} onChange={() => setAnswer(question.number, option.value)} type="radio" /><span><strong>{option.value}</strong> {option.label}</span></label>)}</div> : <input aria-label={`Answer ${question.number}`} onChange={(event) => setAnswer(question.number, event.target.value)} placeholder="Write your answer" value={answers[String(question.number)] || ""} />}</div></article>)}</section>; })}</main>
        <aside className={`reading-answer-panel ${activePanel === "answers" ? "mobile-active" : ""}`}><h2>Answer Sheet</h2><p>Answer keys and explanations remain locked until submission.</p><div className="reading-answer-grid">{attempt.questions.map((question) => { const result = review?.review.results.find((row) => row.number === question.number); return <a className={`reading-answer-box ${result ? (result.correct ? "correct" : "incorrect") : ""}`} href={`#question-${question.number}`} key={`answer-${question.id}`}><strong>{question.number}</strong><span>{answers[String(question.number)] || "-"}</span></a>; })}</div>{review ? <section className="reading-review-panel" aria-label="Reading review after submission"><p className="kicker">Review unlocked after submission</p><h3>{review.rawScore}/{review.maxScore} correct</h3><p>Estimated IELTS-style Reading band: {review.estimatedBand}</p><a className="button secondary" href={`/practice/reading/${encodeURIComponent(review.testCode)}/review/${encodeURIComponent(review.attemptId)}`}>Open persisted review page</a><ol>{review.review.results.map((row) => <li className={row.correct ? "correct" : "incorrect"} key={row.id}><strong>Question {row.number}: {row.correct ? "Correct" : "Incorrect"}</strong><span>Your answer: {row.learnerAnswer || "(blank)"}</span><span>Accepted: {row.correctAnswers.join(" / ")}</span><p>{row.explanation}</p><small>{row.passageReference}</small></li>)}</ol></section> : null}</aside>
      </div>
    </section>
  );
}
