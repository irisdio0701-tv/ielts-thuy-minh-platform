"use client";

import { useRef, useState } from "react";

type UploadState =
  | "idle"
  | "recording"
  | "preview_ready"
  | "submitting_text"
  | "uploading"
  | "uploaded"
  | "blocked"
  | "error";

type ApiResult<T> = {
  ok?: boolean;
  data?: T;
  error?: { code?: string; message?: string };
};

export function SpeakingAudioRecorder() {
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const [state, setState] = useState<UploadState>("idle");
  const [message, setMessage] = useState("Audio upload is optional. Text response fallback remains available.");
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [textResponse, setTextResponse] = useState("");
  const [submissionId, setSubmissionId] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);

  async function startRecording() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setState("blocked");
      setMessage("Browser recording is not supported here. You can continue with text response fallback.");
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
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        setAudioBlob(blob);
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setPreviewUrl(URL.createObjectURL(blob));
        setState("preview_ready");
        setMessage("Recording captured locally. Upload only succeeds when production object storage is configured.");
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setState("recording");
      setMessage("Recording in progress. Stop when you finish your Speaking response.");
    } catch {
      setState("blocked");
      setMessage("Microphone permission was denied. You can retry or use text response fallback.");
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
  }

  async function submitTextFallback() {
    const transcript = textResponse.trim();
    if (!transcript && !audioBlob) {
      setState("error");
      setMessage("Please record audio or enter a text response before submitting.");
      return null;
    }

    if (submissionId) return submissionId;
    setState("submitting_text");
    const response = await fetch("/api/speaking/upload", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        questionId: "speaking-practice-ad-hoc",
        transcript,
        duration: 0,
      }),
    });
    const payload = (await response.json().catch(() => ({}))) as ApiResult<{ submissionId: string }>;
    if (!response.ok || !payload.data?.submissionId) {
      setState("error");
      setMessage(payload.error?.message || "Text fallback could not be saved. Please sign in and try again.");
      return null;
    }
    setSubmissionId(payload.data.submissionId);
    setMessage("Text fallback saved for teacher review.");
    setState("idle");
    return payload.data.submissionId;
  }

  async function uploadAudio() {
    if (!audioBlob) {
      setState("error");
      setMessage("Record audio before uploading, or use the text response fallback.");
      return;
    }

    const savedSubmissionId = await submitTextFallback();
    if (!savedSubmissionId) return;

    setState("uploading");
    setUploadProgress(10);
    const init = await fetch("/api/speaking/audio/init-upload", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        submissionId: savedSubmissionId,
        mimeType: audioBlob.type || "audio/webm",
        fileSizeBytes: audioBlob.size,
        filename: "speaking-response.webm",
      }),
    });
    const initPayload = (await init.json().catch(() => ({}))) as ApiResult<{
      uploadUrl: string;
      assetId: string;
    }>;

    if (!init.ok || !initPayload.data?.uploadUrl || !initPayload.data.assetId) {
      setState(init.status === 503 ? "blocked" : "error");
      setMessage(initPayload.error?.message || "Audio upload is not configured yet. You can continue with text response fallback.");
      return;
    }

    setUploadProgress(45);
    const put = await fetch(initPayload.data.uploadUrl, {
      method: "PUT",
      headers: { "content-type": audioBlob.type || "audio/webm" },
      body: audioBlob,
    });
    if (!put.ok) {
      setState("error");
      setMessage("The signed upload did not complete. Your text fallback remains saved for teacher review.");
      return;
    }

    setUploadProgress(80);
    const finalize = await fetch("/api/speaking/audio/finalize-upload", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ assetId: initPayload.data.assetId }),
    });
    const finalizePayload = (await finalize.json().catch(() => ({}))) as ApiResult<{ uploadStatus: string }>;
    if (!finalize.ok) {
      setState("error");
      setMessage(finalizePayload.error?.message || "Upload could not be finalized. Your text fallback remains saved.");
      return;
    }

    setUploadProgress(100);
    setState("uploaded");
    setMessage("Audio uploaded for private teacher playback. Transcript and AI feedback are not fabricated.");
  }

  return (
    <section className="panel speaking-recorder" data-testid="speaking-audio-recorder">
      <div className="section-heading">
        <div>
          <p className="kicker">Speaking audio upload</p>
          <h2>Record, preview, and upload audio when storage is configured</h2>
        </div>
      </div>
      <p data-testid="speaking-storage-warning">{message}</p>
      <div className="btn-row">
        <button className="button" type="button" onClick={startRecording} disabled={state === "recording"} data-testid="speaking-record-button">
          Record
        </button>
        <button className="button secondary" type="button" onClick={stopRecording} disabled={state !== "recording"} data-testid="speaking-stop-button">
          Stop
        </button>
      </div>
      {previewUrl ? <audio controls src={previewUrl} data-testid="speaking-audio-preview" /> : null}
      <label className="form-field">
        <span>Text response fallback</span>
        <textarea
          value={textResponse}
          onChange={(event) => setTextResponse(event.target.value)}
          placeholder="Type your Speaking response here if audio upload is unavailable."
          rows={6}
          data-testid="speaking-text-fallback"
        />
      </label>
      <div className="btn-row">
        <button className="button secondary" type="button" onClick={submitTextFallback} disabled={state === "submitting_text"} data-testid="speaking-text-submit">
          Submit text fallback
        </button>
        <button className="button" type="button" onClick={uploadAudio} disabled={!audioBlob || state === "uploading"} data-testid="speaking-upload-button">
          Upload audio
        </button>
      </div>
      {state === "uploading" ? <p>Upload progress: {uploadProgress}%</p> : null}
      {submissionId ? <p className="muted">Submission saved: {submissionId}</p> : null}
    </section>
  );
}
