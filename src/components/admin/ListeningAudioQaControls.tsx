"use client";

import { useState } from "react";

type Props = {
  sectionId: string;
  audioUrl: string | null;
  canGenerate: boolean;
  canApprove: boolean;
  ttsConfigured: boolean;
  audioStatus: string;
};

function messageFromPayload(payload: unknown, fallback: string) {
  if (!payload || typeof payload !== "object") return fallback;
  const record = payload as { error?: { message?: string; code?: string }; data?: { audioStatus?: string } };
  if (record.error?.message) return record.error.message;
  if (record.error?.code) return record.error.code;
  if (record.data?.audioStatus) return `Audio status updated to ${record.data.audioStatus}.`;
  return fallback;
}

export function ListeningAudioQaControls({
  sectionId,
  audioUrl,
  canGenerate,
  canApprove,
  ttsConfigured,
  audioStatus,
}: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string>("");
  const [error, setError] = useState<string>("");

  async function callAction(action: "generate" | "approve" | "reject", body: Record<string, unknown> = {}) {
    setBusy(action);
    setMessage("");
    setError("");
    try {
      const response = await fetch(`/api/admin/listening-audio/${encodeURIComponent(sectionId)}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || payload?.ok === false) {
        setError(messageFromPayload(payload, "Audio QA action failed."));
        return;
      }
      setMessage(messageFromPayload(payload, "Audio QA action completed."));
      window.setTimeout(() => window.location.reload(), 650);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Audio QA action failed.");
    } finally {
      setBusy(null);
    }
  }

  const generateDisabled = busy !== null || !canGenerate || !ttsConfigured;
  const approveDisabled = busy !== null || !canApprove || !audioUrl;

  return (
    <div className="review-action-stack">
      <div className="review-action-buttons">
        <button
          className="review-action-button"
          disabled={generateDisabled}
          onClick={() => callAction("generate")}
          title={!ttsConfigured ? "TTS is not configured." : !canGenerate ? "No script/transcript is available." : "Generate or regenerate audio"}
          type="button"
        >
          {busy === "generate" ? "Generating..." : audioStatus === "missing" ? "Generate" : "Regenerate"}
        </button>
        <button
          className="review-action-button good"
          disabled={approveDisabled}
          onClick={() => callAction("approve")}
          type="button"
        >
          {busy === "approve" ? "Approving..." : "Approve"}
        </button>
        <button
          className="review-action-button danger"
          disabled={busy !== null}
          onClick={() => callAction("reject", { reason: "Rejected from admin Listening audio QA table." })}
          type="button"
        >
          {busy === "reject" ? "Rejecting..." : "Reject"}
        </button>
      </div>
      {message ? <p className="review-action-message success-text">{message}</p> : null}
      {error ? <p className="review-action-message error-text">{error}</p> : null}
    </div>
  );
}
