"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type RunnerQuestion = {
  questionId: string;
  skill: string;
  type: string;
  typeLabel: string;
  prompt: string;
  passage: string | null;
  audioPath: string | null;
  transcript: string | null;
  topic: string | null;
  answerText: string;
  isCorrect: boolean | null;
  scoreAwarded: number | null;
  flagged: boolean;
  correctAnswer: string | string[] | null;
  explanation: string | null;
};

type RunnerSection = {
  id: string;
  skill: string;
  title: string;
  timeLimitMinutes: number;
  sortOrder: number;
  moduleStatus?: string;
  submitted?: boolean;
  isCurrent?: boolean;
  isLocked?: boolean;
  questions: RunnerQuestion[];
};

type Props = {
  sessionId: string;
  submitted: boolean;
  initialTimeRemaining: number | null;
  sections: RunnerSection[];
};

function formatTimer(seconds: number | null) {
  if (seconds === null) return "Timer not recorded";
  const minutes = Math.floor(Math.max(0, seconds) / 60);
  const rest = Math.max(0, seconds) % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

export function MockTestSessionRunner({ sessionId, submitted, initialTimeRemaining, sections }: Props) {
  const router = useRouter();
  const initialSection = sections.find((section) => section.isCurrent) || sections[0];
  const [activeSectionId, setActiveSectionId] = useState(initialSection?.id || "");
  const [timeRemaining, setTimeRemaining] = useState(initialTimeRemaining);
  const [answers, setAnswers] = useState(() => {
    const entries: Record<string, string> = {};
    for (const section of sections) {
      for (const question of section.questions) entries[question.questionId] = question.answerText || "";
    }
    return entries;
  });
  const [saving, setSaving] = useState<Record<string, string>>({});
  const [submitMessage, setSubmitMessage] = useState("");
  const [submittingModule, setSubmittingModule] = useState(false);
  const autoSubmittedRef = useRef(false);
  const timeRemainingRef = useRef(timeRemaining);
  const activeSectionSkillRef = useRef<string | null>(null);
  const activeSection = useMemo(
    () => sections.find((section) => section.id === activeSectionId) || initialSection,
    [activeSectionId, initialSection, sections],
  );
  const activeLocked = Boolean(activeSection?.isLocked || activeSection?.submitted || submitted);
  const submittedCount = sections.filter((section) => section.submitted).length;
  const progressPercent = sections.length ? Math.round((submittedCount / sections.length) * 100) : 0;

  useEffect(() => {
    timeRemainingRef.current = timeRemaining;
    activeSectionSkillRef.current = activeSection?.skill || null;
  }, [activeSection?.skill, timeRemaining]);

  async function saveAnswer(questionId: string) {
    if (activeLocked) return;
    setSaving((current) => ({ ...current, [questionId]: "Saving..." }));
    const response = await fetch("/api/mock-test/autosave", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, questionId, answerText: answers[questionId] || "", timeRemaining }),
    });
    const payload = await response.json().catch(() => null);
    setSaving((current) => ({
      ...current,
      [questionId]: response.ok && payload?.ok ? "Saved" : payload?.error?.message || "Save failed",
    }));
  }

  const submitModule = useCallback(async (auto = false) => {
    if (!activeSection || activeLocked) return;
    const confirmed = auto || window.confirm(`Submit ${activeSection.title}? You cannot edit this module after submission.`);
    if (!confirmed) return;
    setSubmittingModule(true);
    setSubmitMessage(auto ? "Time is up. Submitting this module..." : "Submitting module...");
    const response = await fetch("/api/mock-test/submit-module", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, skill: activeSection.skill, timeSpentSeconds: activeSection.timeLimitMinutes * 60 - (timeRemaining || 0) }),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload?.ok) {
      setSubmitMessage(payload?.error?.message || "Module submission failed.");
      setSubmittingModule(false);
      return;
    }
    if (payload.data?.reviewAvailable) router.push(`/mock-test/session/${sessionId}/report`);
    else {
      const nextSection = sections.find((section) => section.skill === payload.data?.currentSection);
      if (nextSection) setActiveSectionId(nextSection.id);
      setSubmitMessage(`${activeSection.title} submitted. Next module is unlocked.`);
      router.refresh();
    }
    setSubmittingModule(false);
  }, [activeLocked, activeSection, router, sections, sessionId, timeRemaining]);

  useEffect(() => {
    if (submitted || activeLocked || timeRemaining === null) return;
    if (timeRemaining <= 0) {
      if (!autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        void submitModule(true);
      }
      return;
    }
    const timer = window.setInterval(() => {
      setTimeRemaining((current) => (current === null ? null : Math.max(0, current - 1)));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeLocked, submitted, submitModule, timeRemaining]);

  useEffect(() => {
    if (submitted || timeRemainingRef.current === null) return;
    const heartbeat = window.setInterval(() => {
      void fetch("/api/mock-test/heartbeat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          timeRemaining: timeRemainingRef.current,
          currentSection: activeSectionSkillRef.current,
        }),
      }).catch(() => null);
    }, 15000);
    return () => window.clearInterval(heartbeat);
  }, [sessionId, submitted]);

  return (
    <div className="panel" data-testid="mock-exam-room-shell">
      <div className="split-header">
        <div>
          <p className="kicker">Persisted IELTS mock session</p>
          <h2>{submitted ? "Review Mode" : "Module Test Mode"}</h2>
          <p className="muted">Modules unlock in order. Review material appears only after each module is submitted.</p>
        </div>
        <div className="metric-card compact">
          <span className="kicker">Current module timer</span>
          <strong>{formatTimer(timeRemaining)}</strong>
          {!submitted && timeRemaining !== null && timeRemaining <= 60 ? <small>Final minute</small> : null}
        </div>
      </div>

      <div className="mock-module-progress" aria-label="Mock test module progress" data-testid="mock-module-progress">
        <div className="progress-track" aria-hidden="true">
          <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
        </div>
        <div className="mock-module-steps">
          {sections.map((section, index) => (
            <button
              className={`mock-module-step ${section.id === activeSection?.id ? "active" : ""} ${section.submitted ? "submitted" : ""}`}
              data-testid={`mock-module-step-${section.skill}`}
              disabled={Boolean(section.isLocked && !section.submitted)}
              key={`${section.id}-step`}
              type="button"
              onClick={() => setActiveSectionId(section.id)}
            >
              <strong>{index + 1}. {section.skill}</strong>
              <span>{section.submitted ? "Submitted" : section.isLocked ? "Locked" : "Unlocked"}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="btn-row">
        {sections.map((section) => (
          <button
            className={section.id === activeSection?.id ? "button" : "button secondary"}
            disabled={Boolean(section.isLocked && !section.submitted)}
            key={section.id}
            type="button"
            onClick={() => setActiveSectionId(section.id)}
          >
            {section.title} ({section.questions.length}) - {section.submitted ? "submitted" : section.isLocked ? "locked" : "current"}
          </button>
        ))}
      </div>

      {activeSection ? (
        <section className="exam-paper">
          <header className="exam-paper-header">
            <span>{activeSection.skill.toUpperCase()}</span>
            <strong>{activeSection.title}</strong>
            <span>{activeSection.submitted ? "Submitted" : activeSection.isLocked ? "Locked" : `${activeSection.timeLimitMinutes} minutes`}</span>
          </header>
          {activeSection.isLocked && !activeSection.submitted ? <p className="ielts-submit-warning">This module is locked until earlier modules are submitted.</p> : null}
          {activeSection.questions.map((question, index) => (
            <article className="exam-question-row" key={question.questionId}>
              <div className="exam-question-number">{index + 1}</div>
              <div className="exam-question-main">
                <p className="kicker">{question.typeLabel}</p>
                {question.passage ? <blockquote className="reading-passage-preview">{question.passage}</blockquote> : null}
                {question.audioPath ? (
                  <audio controls data-testid="listening-audio-player" preload="metadata" src={question.audioPath}>
                    Audio playback is not supported in this browser.
                  </audio>
                ) : null}
                {activeSection.submitted && question.transcript ? (
                  <details className="mock-transcript-unlocked">
                    <summary>Transcript unlocked after Listening submission</summary>
                    <p>{question.transcript}</p>
                  </details>
                ) : null}
                <p>{question.prompt}</p>
                <textarea
                  aria-label={`Answer for ${question.questionId}`}
                  data-testid={`mock-answer-${question.questionId}`}
                  disabled={activeLocked}
                  onBlur={() => saveAnswer(question.questionId)}
                  onChange={(event) => setAnswers((current) => ({ ...current, [question.questionId]: event.target.value }))}
                  placeholder="Write your answer here"
                  value={answers[question.questionId] || ""}
                />
                <div className="btn-row">
                  <button className="button secondary" type="button" onClick={() => saveAnswer(question.questionId)} disabled={activeLocked}>
                    Save Answer
                  </button>
                  <span className="muted">{saving[question.questionId] || "Autosaves when you leave the answer box. Timer heartbeat saves every 15 seconds."}</span>
                </div>
                {activeSection.submitted ? (
                  <div className={question.isCorrect ? "answer-review correct" : "answer-review incorrect"}>
                    <strong>{question.isCorrect ? "Correct" : "Review needed"}</strong>
                    <p>Correct answer: {Array.isArray(question.correctAnswer) ? question.correctAnswer.join(", ") : question.correctAnswer || "Teacher review required"}</p>
                    {question.explanation ? <p>{question.explanation}</p> : null}
                  </div>
                ) : null}
              </div>
            </article>
          ))}
        </section>
      ) : (
        <p>No section is available for this session.</p>
      )}

      <div className="btn-row">
        <button className="button" data-testid="submit-module-button" type="button" onClick={() => submitModule(false)} disabled={activeLocked || submittingModule}>
          {activeSection?.submitted ? "Module Submitted" : submittingModule ? "Submitting..." : "Submit Current Module"}
        </button>
        {submitted ? <a className="button secondary" href={`/mock-test/session/${sessionId}/report`}>Open Score Report</a> : null}
      </div>
      {submitMessage ? <p>{submitMessage}</p> : null}
    </div>
  );
}
