"use client";

import { useState } from "react";

type ReviewAction = "request_changes" | "reject" | "archive" | "teacher_verify" | "mark_student_ready" | "publish";

type Props = {
  questionId: string;
  status: string;
};

const actions: Array<{ action: ReviewAction; label: string; tone: "neutral" | "good" | "warn" | "danger" }> = [
  { action: "request_changes", label: "Request changes", tone: "warn" },
  { action: "teacher_verify", label: "Teacher verify", tone: "good" },
  { action: "mark_student_ready", label: "Mark ready", tone: "good" },
  { action: "archive", label: "Archive", tone: "danger" },
];

export function ContentReviewActionButtons({ questionId, status }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string>("");

  async function run(action: ReviewAction) {
    setBusy(action);
    setMessage("");
    try {
      const response = await fetch("/api/admin/content-review/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: questionId,
          action,
          comment: `Action ${action} from Content Review Center. Previous status: ${status}`,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setMessage(data?.reasons?.length ? data.reasons.slice(0, 2).join("; ") : data?.error || "Action failed.");
        return;
      }
      setMessage(`Saved: ${data.status}`);
      window.setTimeout(() => window.location.reload(), 700);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Action failed.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="review-action-stack">
      <div className="review-action-buttons">
        {actions.map((item) => (
          <button
            key={item.action}
            className={`review-action-button ${item.tone}`}
            type="button"
            disabled={Boolean(busy)}
            onClick={() => run(item.action)}
          >
            {busy === item.action ? "Saving..." : item.label}
          </button>
        ))}
      </div>
      {message ? <p className="review-action-message">{message}</p> : null}
    </div>
  );
}
