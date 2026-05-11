"use client";

import { useMemo, useState } from "react";
import { normalizeForTTS } from "@/lib/audio/pronunciation-normalizer";

type RenderResult = {
  audioId?: string;
  renderId?: string;
  audioUrl?: string;
  renderStatus?: string;
  durationSeconds?: number;
  characterCount?: number;
  ttsCharacterCount?: number;
  visibleTranscript?: string;
  ttsPreviewText?: string;
  validation?: Record<string, unknown>;
};

const TURN_TEMPLATES: Record<number, string> = {
  1: [
    "Narrator|narrator|narratorFemaleAU|900|Good morning. You are listening to IELTS Listening Section One.",
    "Student|student|studentMaleAU|250|Good morning. I would like to ask about student accommodation.",
    "Officer|officer|officerFemaleAU|250|Of course. Are you looking for a room on campus?",
  ].join("\n"),
  2: "Guide|speaker|narratorFemaleAU|700|Welcome to the community museum. Today I will explain the main facilities available to visitors.",
  3: [
    "Student A|student|studentFemaleAU|250|We need to decide how to organise our research presentation.",
    "Student B|student|studentMaleAU|250|I think the introduction should explain our survey method first.",
    "Tutor|tutor|tutorMaleGB|500|That would work, but make sure you connect it to the research question.",
  ].join("\n"),
  4: "Lecturer|lecturer|lecturerFemaleAU|1500|Today we are going to examine how urban tree cover influences temperature patterns in large cities.",
};

function turnsFromEditor(value: string) {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const [speakerName, speakerRole, voiceKey, pauseAfterMs, ...textParts] = line.split("|");
      return {
        id: `turn-${String(index + 1).padStart(3, "0")}`,
        speakerName: (speakerName || "").trim(),
        speakerRole: (speakerRole || "speaker").trim(),
        voiceKey: (voiceKey || "").trim(),
        pauseAfterMs: Number(pauseAfterMs || 250),
        text: textParts.join("|").trim(),
      };
    });
}

function transcriptFromTurns(value: string) {
  return turnsFromEditor(value).map((turn) => `${turn.speakerName}: ${turn.text}`).join("\n");
}

function payloadMessage(payload: unknown, fallback: string) {
  if (!payload || typeof payload !== "object") return fallback;
  const record = payload as { error?: { message?: string; code?: string }; data?: RenderResult; renderStatus?: string };
  if (record.error?.message) return record.error.message;
  if (record.error?.code) return record.error.code;
  if (record.data?.renderStatus) return `Audio render status: ${record.data.renderStatus}`;
  if (record.renderStatus) return `Audio render status: ${record.renderStatus}`;
  return fallback;
}

export function GoogleIeltsListeningRendererPanel() {
  const [section, setSection] = useState(1);
  const [title, setTitle] = useState("IELTS THÙY MINH Listening Section 1 Practice");
  const [turnEditor, setTurnEditor] = useState(TURN_TEMPLATES[1]);
  const [speakingRate, setSpeakingRate] = useState(0.94);
  const [pitch, setPitch] = useState(0);
  const [confirmBulk, setConfirmBulk] = useState(false);
  const [busy, setBusy] = useState<"render" | "rerender" | "publish" | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<RenderResult | null>(null);

  const speakerTurns = useMemo(() => turnsFromEditor(turnEditor), [turnEditor]);
  const visibleTranscript = useMemo(() => transcriptFromTurns(turnEditor), [turnEditor]);
  const ttsPreviewText = useMemo(() => normalizeForTTS(visibleTranscript), [visibleTranscript]);
  const characterCount = visibleTranscript.length;
  const ttsCharacterCount = ttsPreviewText.length;
  const costNote = ttsCharacterCount > 50_000
    ? "Too large: split this script before rendering."
    : ttsCharacterCount > 4500
      ? "Large render: admin confirmation is required."
      : "Within single-render safety limit.";

  function updateSection(value: number) {
    setSection(value);
    setTurnEditor(TURN_TEMPLATES[value] || TURN_TEMPLATES[1]);
    setTitle(`IELTS THÙY MINH Listening Section ${value} Practice`);
    setResult(null);
  }

  async function callRender(forceRerender: boolean) {
    setBusy(forceRerender ? "rerender" : "render");
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/admin/audio/render-ielts-listening", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "render",
          section,
          title,
          visibleTranscript,
          speakerTurns,
          settings: {
            audioEncoding: "MP3",
            defaultLanguageCode: "en-AU",
            defaultSpeakingRate: speakingRate,
            defaultPitch: pitch,
          },
          voiceSettings: { provider: "google_cloud_text_to_speech", auth: "application_default_credentials" },
          speakingRate,
          pitch,
          confirmBulk,
          forceRerender,
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || payload?.ok === false || payload?.success === false) {
        setError(payloadMessage(payload, "Audio render failed."));
        return;
      }
      setResult(payload.data || payload);
      setMessage(payloadMessage(payload, "Audio render completed."));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Audio render failed.");
    } finally {
      setBusy(null);
    }
  }

  async function publishAudio() {
    if (!result?.audioId && !result?.renderId) {
      setError("Render audio first before publishing audio.");
      return;
    }
    setBusy("publish");
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/admin/audio/render-ielts-listening", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "publish", audioId: result.audioId || result.renderId }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || payload?.ok === false || payload?.success === false) {
        setError(payloadMessage(payload, "Publish audio failed."));
        return;
      }
      setResult(payload.data || payload);
      setMessage("Audio marked published. This does not publish any mock test.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Publish audio failed.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="panel" data-testid="google-ielts-listening-renderer">
      <div className="split-header">
        <div>
          <p className="kicker">Google Cloud Text-to-Speech</p>
          <h2>IELTS Listening Audio Renderer</h2>
          <p>
            Backend-only renderer using Google Application Default Credentials. The frontend only calls this platform API;
            no Google credentials or tokens are exposed to the browser.
          </p>
        </div>
        <article className="metric-card compact">
          <span>TTS characters</span>
          <strong>{ttsCharacterCount.toLocaleString()}</strong>
          <p>{costNote}</p>
        </article>
      </div>

      <div className="grid grid-2">
        <label>
          Section style
          <select value={section} onChange={(event) => updateSection(Number(event.target.value))}>
            <option value={1}>Section 1 - casual conversation, 2 speakers + optional narrator</option>
            <option value={2}>Section 2 - public information monologue</option>
            <option value={3}>Section 3 - academic conversation, 2-4 speakers + optional narrator</option>
            <option value={4}>Section 4 - academic lecture monologue</option>
          </select>
        </label>
        <label>
          Title
          <input value={title} onChange={(event) => setTitle(event.target.value)} />
        </label>
      </div>

      <label>
        Speaker turn editor: speakerName|speakerRole|voiceKey|pauseAfterMs|text
        <textarea rows={8} value={turnEditor} onChange={(event) => setTurnEditor(event.target.value)} />
      </label>

      <div className="grid grid-2">
        <label>
          Default speaking rate
          <input type="number" min="0.65" max="1.25" step="0.01" value={speakingRate} onChange={(event) => setSpeakingRate(Number(event.target.value))} />
        </label>
        <label>
          Default pitch
          <input type="number" min="-10" max="10" step="0.5" value={pitch} onChange={(event) => setPitch(Number(event.target.value))} />
        </label>
      </div>

      <div className="grid grid-2">
        <article className="metric-card">
          <span>Visible transcript preview</span>
          <strong>Student/admin text keeps IELTS</strong>
          <pre>{visibleTranscript}</pre>
        </article>
        <article className="metric-card">
          <span>TTS preview</span>
          <strong>Audio text says eye eltz</strong>
          <pre>{ttsPreviewText}</pre>
        </article>
      </div>

      <label className="inline-check">
        <input type="checkbox" checked={confirmBulk} onChange={(event) => setConfirmBulk(event.target.checked)} />
        Confirm large render cost if this script exceeds the configured single-render threshold.
      </label>

      <div className="review-action-buttons">
        <button type="button" className="review-action-button" disabled={busy !== null || !visibleTranscript.trim()} onClick={() => callRender(false)}>
          {busy === "render" ? "Rendering..." : "Render Audio"}
        </button>
        <button type="button" className="review-action-button" disabled={busy !== null || !visibleTranscript.trim()} onClick={() => callRender(true)}>
          {busy === "rerender" ? "Re-rendering..." : "Re-render Audio"}
        </button>
        <button type="button" className="review-action-button good" disabled={busy !== null || !result?.audioUrl || result.renderStatus !== "completed"} onClick={publishAudio}>
          {busy === "publish" ? "Publishing..." : "Publish Audio"}
        </button>
      </div>

      {result?.audioUrl ? (
        <article className="metric-card">
          <span>Preview Audio</span>
          <strong>{result.renderStatus || "rendered"}</strong>
          <audio controls preload="metadata" src={result.audioUrl} style={{ width: "100%" }} />
          <p>Duration: {result.durationSeconds || "pending"} seconds. Audio ID: {result.audioId || result.renderId}</p>
        </article>
      ) : null}

      {message ? <p className="success-text">{message}</p> : null}
      {error ? <p className="error-text">{error}</p> : null}

      {result?.validation ? (
        <details>
          <summary>Validation details</summary>
          <pre>{JSON.stringify(result.validation, null, 2)}</pre>
        </details>
      ) : null}
    </section>
  );
}
