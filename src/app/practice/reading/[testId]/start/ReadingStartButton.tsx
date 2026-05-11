"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function ReadingStartButton({ testCode }: { testCode: string }) {
  const router = useRouter();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function startAttempt() {
    setStarting(true);
    setError(null);
    try {
      const response = await fetch("/api/practice/reading/attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ testId: testCode }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.ok) throw new Error(payload?.error?.message || "Could not start this Reading attempt.");
      router.push(`/practice/reading/${encodeURIComponent(payload.data.testCode)}/attempt/${encodeURIComponent(payload.data.attemptId)}`);
    } catch (startError) {
      setError(startError instanceof Error ? startError.message : "Could not start this Reading attempt.");
    } finally {
      setStarting(false);
    }
  }

  return (
    <div>
      <button className="button" disabled={starting} onClick={startAttempt} type="button">
        {starting ? "Starting..." : "Start or resume 60-minute Reading attempt"}
      </button>
      {error ? <p className="ielts-submit-warning">{error}</p> : null}
    </div>
  );
}
