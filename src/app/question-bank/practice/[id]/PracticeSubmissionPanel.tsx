"use client";

import { useEffect, useMemo, useRef, useState } from "react";

export type PracticeSubmissionRow = {
  number: string;
  prompt: string;
  placeholder: string;
  options?: string[];
  correctAnswers?: string[];
  explanation?: string;
};

type ScoredPracticeRow = PracticeSubmissionRow & {
  correctAnswers: string[];
  explanation: string;
  student: string;
  correct: boolean;
};

type Skill = "reading" | "listening" | "writing" | "speaking";

type AIResult = {
  overallScore?: number;
  estimatedBandOrPteScore?: string;
  confidence?: number;
  explanation?: string;
  nextSteps?: string[];
  feedback?: string[];
  strengths?: string[];
  weaknesses?: string[];
  actionableFeedback?: string[];
  highImpactFixes?: string[];
  sentenceCorrections?: unknown[];
  subScores?: Record<string, number>;
};

function wordCount(value: string) {
  return value.trim().split(/\s+/u).filter(Boolean).length;
}

function minimumConstructedWords(skill: Skill, prompt: string) {
  if (skill === "speaking") return 20;
  const text = prompt.toLowerCase();
  if (text.includes("task 2") || text.includes("essay") || text.includes("250 words")) return 250;
  return 150;
}

async function postJson(path: string, body: Record<string, unknown>) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload?.ok === false) {
    throw new Error(payload?.error?.message || payload?.error?.code || "AI scoring is unavailable.");
  }
  return payload.result as AIResult;
}

async function postApi(path: string, body: Record<string, unknown>) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload?.ok === false) {
    throw new Error(payload?.error?.message || payload?.error?.code || "Submission could not be saved.");
  }
  return payload.data as Record<string, unknown>;
}

function writingApiTaskType(prompt: string) {
  const text = prompt.toLowerCase();
  return text.includes("task 2") || text.includes("essay") || text.includes("250 words") ? "task_2" : "academic_task_1";
}

export function PracticeSubmissionPanel({
  skill,
  questionId,
  prompt,
  rows,
}: {
  skill: Skill;
  questionId: string;
  prompt: string;
  rows: PracticeSubmissionRow[];
}) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AIResult | null>(null);
  const [draft, setDraft] = useState("");
  const [scoredRows, setScoredRows] = useState<ScoredPracticeRow[] | null>(null);
  const [postSubmitTranscript, setPostSubmitTranscript] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordingError, setRecordingError] = useState<string | null>(null);
  const [recordingUrl, setRecordingUrl] = useState<string | null>(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [transcribing, setTranscribing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const objective = skill === "reading" || skill === "listening";
  const score = useMemo(() => scoredRows?.filter((row) => row.correct).length ?? 0, [scoredRows]);

  useEffect(() => {
    if (!recording) return undefined;
    const timer = window.setInterval(() => setRecordingSeconds((current) => current + 1), 1000);
    return () => window.clearInterval(timer);
  }, [recording]);

  async function submitObjective() {
    setAiError(null);
    setAiResult(null);
    setScoredRows(null);
    setPostSubmitTranscript(null);
    setAiLoading(true);
    try {
      const scoreResponse = await fetch("/api/practice/score-objective", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId, answers }),
      });
      const scorePayload = await scoreResponse.json().catch(() => ({}));
      if (!scoreResponse.ok || scorePayload?.ok === false) {
        throw new Error(scorePayload?.error || "Objective scoring is unavailable.");
      }
      const scored = (scorePayload.results || []) as ScoredPracticeRow[];
      setScoredRows(scored);
      setPostSubmitTranscript(typeof scorePayload.transcript === "string" ? scorePayload.transcript : null);
      setSubmitted(true);

      const mistakes = scored
        .filter((row) => !row.correct)
        .map((row) => `Question ${row.number}: student answered "${row.student || "(blank)"}"; correct answer: ${row.correctAnswers.join(" / ")}. ${row.explanation}`)
        .join("\n");
      if (!mistakes) {
        setAiResult({
          feedback: ["Excellent accuracy. Review spelling and transfer answers carefully in the real IELTS test."],
          confidence: 1,
        });
      } else {
        const result = await postJson("/api/ai/scoring/objective", {
          questionId,
          skillType: skill,
          question: `IELTS ${skill} answer review for ${rows.length} questions`,
          correctAnswer: scored.map((row) => `${row.number}. ${row.correctAnswers.join(" / ")}`).join("; "),
          studentAnswer: scored.map((row) => `${row.number}. ${row.student || "(blank)"}`).join("; "),
          passageOrTranscript: mistakes,
        });
        setAiResult(result);
      }
    } catch (error) {
      setAiError(error instanceof Error ? error.message : "AI explanation is unavailable.");
    } finally {
      setAiLoading(false);
    }
  }

  async function submitConstructedResponse() {
    setSubmitted(true);
    setAiError(null);
    setAiResult(null);
    setAiLoading(true);
    try {
      if (skill === "writing") {
        const saved = await postApi("/api/student/writing/submit", {
          taskId: questionId,
          taskType: writingApiTaskType(prompt),
          prompt,
          answer: draft,
        });
        setAiResult({
          overallScore: typeof saved.estimatedBand === "number" ? saved.estimatedBand : undefined,
          estimatedBandOrPteScore: typeof saved.estimatedBand === "number" ? `Practice estimate: Band ${saved.estimatedBand}` : "Teacher review pending",
          feedback: [
            "Your Writing response has been saved for teacher review.",
            ...(Array.isArray(saved.validationWarnings) ? saved.validationWarnings.map(String) : []),
          ],
          nextSteps: ["Review teacher feedback after it is released in the Review Center."],
          confidence: 0.7,
        });
      } else {
        const saved = await postApi("/api/speaking/upload", {
          questionId,
          transcript: draft,
          duration: recordingSeconds,
        });
        setAiResult({
          estimatedBandOrPteScore: "Teacher review pending",
          feedback: [
            "Your Speaking transcript/response has been saved.",
            String(saved.feedbackStatus || "Teacher review pending."),
          ],
          nextSteps: ["A teacher can review Fluency and Coherence, Lexical Resource, Grammar, and Pronunciation when feedback is released."],
          confidence: 0.6,
        });
      }
    } catch (error) {
      setAiError(error instanceof Error ? error.message : "Submission could not be saved.");
    } finally {
      setAiLoading(false);
    }
  }

  async function startRecording() {
    setRecordingError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setRecordingError("This browser does not support in-browser audio recording. Use Chrome, Edge, or Safari and allow microphone access.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (recordingUrl) URL.revokeObjectURL(recordingUrl);
        setRecordingUrl(URL.createObjectURL(blob));
        mediaRecorderRef.current = null;
        stream.getTracks().forEach((track) => track.stop());
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordingSeconds(0);
      setRecording(true);
    } catch (error) {
      setRecordingError(error instanceof Error ? error.message : "Microphone permission was denied or recording failed.");
    }
  }

  function stopRecording() {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }
    setRecording(false);
  }

  function clearRecording() {
    if (recordingUrl) URL.revokeObjectURL(recordingUrl);
    setRecordingUrl(null);
    chunksRef.current = [];
    setRecordingSeconds(0);
    setRecordingError(null);
  }

  async function transcribeRecording() {
    if (!recordingUrl) {
      setRecordingError("Record an answer before requesting transcription.");
      return;
    }
    setRecordingError(null);
    setTranscribing(true);
    try {
      const blob = await fetch(recordingUrl).then((response) => response.blob());
      const audioBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("Could not read the recording."));
        reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
        reader.readAsDataURL(blob);
      });
      const response = await fetch("/api/ai/audio/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64,
          filename: `speaking-${questionId}.webm`,
          mimeType: blob.type || "audio/webm",
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || payload?.ok === false) {
        throw new Error(payload?.error?.message || payload?.error?.code || "Transcription is unavailable.");
      }
      setDraft(String(payload.transcript || "").trim());
    } catch (error) {
      setRecordingError(error instanceof Error ? error.message : "Transcription failed.");
    } finally {
      setTranscribing(false);
    }
  }

  if (!objective) {
    const minimum = minimumConstructedWords(skill, prompt);
    const count = wordCount(draft);
    const tooShort = count > 0 && count < minimum;
    return (
      <section className="ielts-ai-submit-panel" aria-label={`${skill} AI scoring panel`}>
        <div className="ielts-sheet-header compact">
          <div>
            <p className="sheet-label">{skill === "writing" ? "IELTS Writing Response" : "IELTS Speaking Response"}</p>
            <h2>{skill === "writing" ? "Submit for Practice Band Feedback" : "Submit Speaking Transcript for Feedback"}</h2>
          </div>
          <div className="sheet-module">{count} words</div>
        </div>
        <label className="writing-response-box standalone">
          <span>{skill === "writing" ? "Write your answer below" : "Paste or type your spoken-answer transcript"}</span>
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={skill === "writing" ? "Write your IELTS response here." : "Record/transcribe your answer, then submit for IELTS Speaking-style feedback."}
          />
        </label>
        {skill === "speaking" ? (
          <div className="speaking-live-recorder">
            <div>
              <strong>{recording ? "Recording in progress" : "Browser speaking recorder"}</strong>
              <p>Record your answer, replay it, transcribe it if configured, then submit for IELTS Speaking-style practice feedback.</p>
              <span className={`recording-pill ${recording ? "live" : ""}`}>
                <span className="recording-dot" />
                {recording ? `Recording ${Math.floor(recordingSeconds / 60)}:${String(recordingSeconds % 60).padStart(2, "0")}` : "Ready"}
              </span>
            </div>
            <div className="speaking-recorder-actions">
              {!recording ? (
                <button onClick={startRecording} type="button">Start Recording</button>
              ) : (
                <button onClick={stopRecording} type="button">Stop Recording</button>
              )}
              <button disabled={!recordingUrl || transcribing} onClick={transcribeRecording} type="button">
                {transcribing ? "Transcribing..." : "Transcribe Recording"}
              </button>
              <button className="secondary" disabled={!recordingUrl || recording} onClick={clearRecording} type="button">
                Delete / Re-record
              </button>
            </div>
            {recordingUrl ? <audio controls src={recordingUrl} /> : null}
            {recordingError ? <p className="ielts-submit-warning">{recordingError}</p> : null}
          </div>
        ) : null}
        {tooShort ? (
          <p className="ielts-submit-warning">This response is too short for reliable IELTS-style practice feedback. Minimum expected length: {minimum} words.</p>
        ) : null}
        <div className="ielts-sheet-actions">
          <button disabled={!draft.trim() || tooShort || aiLoading} onClick={submitConstructedResponse} type="button">
            {aiLoading ? "Saving..." : "Submit Response"}
          </button>
        </div>
        <PracticeAIResult result={aiResult} error={aiError} loading={aiLoading} />
      </section>
    );
  }

  return (
    <section className={`ielts-answer-sheet ${skill}`} aria-label="IELTS-style answer sheet">
      <div className="ielts-sheet-header">
        <div>
          <p className="sheet-label">IELTS-style Answer Sheet</p>
          <h2>{skill === "listening" ? "Listening Answer Sheet" : "Reading Answer Sheet"}</h2>
        </div>
        <div className="sheet-module">{skill === "listening" ? "Listening" : "Reading"}</div>
      </div>
      <div className="ielts-candidate-strip">
        <span>Candidate No. __________</span>
        <span>Centre No. __________</span>
        <span>Module: {skill === "listening" ? "Listening" : "Reading"}</span>
        <span>Date ____ / ____ / ____</span>
      </div>
      <p className="ielts-sheet-instruction">
        Write your answers in the numbered boxes below. Use capital letters for letter choices.
        Spelling must be accurate for completion and short-answer questions.
      </p>
      <div className="ielts-answer-table" role="table" aria-label="Numbered IELTS answer boxes">
        <div className="ielts-answer-row header" role="row">
          <span>Q</span>
          <span>Answer</span>
        </div>
        {rows.map((row) => (
          <div className={`ielts-answer-row ${submitted ? (scoredRows?.find((result) => result.number === row.number)?.correct ? "correct" : "incorrect") : ""}`} role="row" key={`${row.number}-${row.prompt}`}>
            <strong>{row.number}</strong>
            <div className="ielts-answer-control">
              {row.options ? (
                <div className="ielts-radio-grid">
                  {row.options.map((option) => (
                    <label key={option}>
                      <input
                        checked={(answers[row.number] || "") === option}
                        name={`answer-${questionId}-${row.number}`}
                        onChange={() => setAnswers((current) => ({ ...current, [row.number]: option }))}
                        type="radio"
                        value={option}
                      />
                      <span>{option}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <input
                  aria-label={`Answer ${row.number}`}
                  onChange={(event) => setAnswers((current) => ({ ...current, [row.number]: event.target.value }))}
                  placeholder={row.placeholder}
                  value={answers[row.number] || ""}
                />
              )}
            </div>
          </div>
        ))}
      </div>
      <div className="ielts-sheet-actions">
        <button onClick={submitObjective} type="button">{submitted ? "Resubmit Answers" : `Submit ${skill === "listening" ? "Listening" : "Reading"} Answers`}</button>
        <button className="secondary" onClick={() => { setAnswers({}); setSubmitted(false); setAiError(null); setAiResult(null); setScoredRows(null); setPostSubmitTranscript(null); }} type="button">Clear answers</button>
      </div>
      {submitted && scoredRows ? (
        <section className="ielts-score-report" aria-label="IELTS score report">
          <div>
            <p className="sheet-label">Result</p>
            <h3>{score}/{scoredRows.length} correct</h3>
          </div>
          <ol>
            {scoredRows.map((row) => (
              <li className={row.correct ? "correct" : "incorrect"} key={row.number}>
                <strong>Question {row.number}: {row.correct ? "Correct" : "Incorrect"}</strong>
                <span>Your answer: {row.student || "(blank)"}</span>
                <span>Accepted answer: {row.correctAnswers.join(" / ")}</span>
                <p>{row.explanation}</p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
      {submitted && postSubmitTranscript ? (
        <section className="ielts-score-report" aria-label="Listening transcript after submission">
          <p className="sheet-label">Transcript unlocked after submission</p>
          <h3>Listening transcript</h3>
          <p>{postSubmitTranscript}</p>
        </section>
      ) : null}
      <PracticeAIResult result={aiResult} error={aiError} loading={aiLoading} />
    </section>
  );
}

function PracticeAIResult({ result, error, loading }: { result: AIResult | null; error: string | null; loading: boolean }) {
  if (loading) return <p className="ielts-ai-status">Saving the submission and preparing available practice feedback...</p>;
  if (error) return <p className="ielts-submit-warning">AI feedback is unavailable: {error}</p>;
  if (!result) return null;
  return (
    <section className="ielts-ai-feedback" aria-label="AI feedback">
      <p className="sheet-label">AI-supported feedback</p>
      {typeof result.overallScore === "number" || result.estimatedBandOrPteScore ? (
        <h3>{result.estimatedBandOrPteScore || `Estimated score: ${result.overallScore}`}</h3>
      ) : null}
      {result.subScores ? (
        <div className="ielts-ai-subscores">
          {Object.entries(result.subScores).map(([key, value]) => (
            <span key={key}>{key}: {value}</span>
          ))}
        </div>
      ) : null}
      {result.explanation ? <p>{result.explanation}</p> : null}
      {[...(result.nextSteps || []), ...(result.feedback || []), ...(result.actionableFeedback || []), ...(result.highImpactFixes || [])].length ? (
        <ul>
          {[...(result.nextSteps || []), ...(result.feedback || []), ...(result.actionableFeedback || []), ...(result.highImpactFixes || [])].map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : null}
      {result.strengths?.length ? <p><strong>Strengths:</strong> {result.strengths.join(" ")}</p> : null}
      {result.weaknesses?.length ? <p><strong>Weaknesses:</strong> {result.weaknesses.join(" ")}</p> : null}
      {typeof result.confidence === "number" ? <p className="ielts-ai-status">Confidence: {Math.round(result.confidence * 100)}%</p> : null}
    </section>
  );
}
