"use client";

import { useState } from "react";

const confirmation = "You are about to publish [X] question items that passed automated QA. These items have not been individually reviewed by a human. Are you sure you want to publish this batch?";

export function BatchPublishControls() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function publishReadyBatch() {
    const approved = window.confirm(confirmation);
    if (!approved) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/content-batch-approval/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation }),
      });
      const data = await response.json();
      if (!response.ok) {
        setMessage(data?.error?.message || data?.error || "Batch publish failed.");
        return;
      }
      setMessage(`Published ${data?.data?.published ?? 0} DB-backed content item(s).`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Batch publish failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="review-action-stack">
      <div className="review-action-buttons">
        <button className="review-action-button good" type="button" disabled={busy} onClick={publishReadyBatch}>
          {busy ? "Publishing..." : "Publish Ready DB Batch"}
        </button>
        <a className="review-action-button neutral" href="/api/admin/content-batch-approval/report">Export QA Report</a>
        <a className="review-action-button warn" href="/admin/content-review?status=needs_review">Send Risk Items to Review</a>
      </div>
      {message ? <p className="review-action-message">{message}</p> : null}
    </div>
  );
}
