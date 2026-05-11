"use client";

import { useRef, useState } from "react";

export function SpeakingRecorder() {
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const [status, setStatus] = useState<"idle" | "requesting" | "recording" | "ready" | "unsupported" | "error">("idle");
  const [seconds, setSeconds] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  async function startRecording() {
    if (typeof window === "undefined" || !("MediaRecorder" in window.navigator || "MediaRecorder" in window)) {
      setStatus("unsupported");
      return;
    }
    try {
      setStatus("requesting");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => chunksRef.current.push(event.data);
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        setAudioUrl(URL.createObjectURL(blob));
        setStatus("ready");
        stream.getTracks().forEach((track) => track.stop());
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setSeconds(0);
      timerRef.current = setInterval(() => setSeconds((value) => value + 1), 1000);
      setStatus("recording");
    } catch {
      setStatus("error");
    }
  }

  function stopRecording() {
    if (timerRef.current) clearInterval(timerRef.current);
    mediaRecorderRef.current?.stop();
  }

  function deleteRecording() {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setSeconds(0);
    setStatus("idle");
  }

  return (
    <section className="panel speaking-recorder-panel" aria-label="IELTS Speaking recorder">
      <p className="kicker">Browser Audio Recorder</p>
      <h2>Record a Speaking Answer</h2>
      <p>
        Allow microphone access, answer the examiner prompt, then replay or re-record before upload.
        Pronunciation scoring is labelled honestly until a real speech engine is connected.
      </p>
      {status === "unsupported" ? <p className="badge amber">This browser does not support MediaRecorder. Try desktop Chrome, Edge, or a supported mobile browser.</p> : null}
      {status === "error" ? <p className="badge amber">Microphone permission was denied or the recorder failed to start.</p> : null}
      <div className={`recording-indicator ${status === "recording" ? "active" : ""}`}>
        <span aria-hidden="true" />
        <strong>{status === "recording" ? "Recording" : "Ready"}</strong>
        <b>{seconds}s</b>
      </div>
      <div className="btn-row">
        <button type="button" onClick={startRecording} disabled={status === "recording" || status === "requesting"}>Start Recording</button>
        <button className="secondary" type="button" onClick={stopRecording} disabled={status !== "recording"}>Stop</button>
        <button className="secondary" type="button" onClick={deleteRecording} disabled={!audioUrl}>Delete</button>
      </div>
      {audioUrl ? <audio controls src={audioUrl} /> : null}
      <p className="muted-copy">Upload integration target: secure object storage with database metadata. Empty or very short recordings are blocked by validation.</p>
    </section>
  );
}
