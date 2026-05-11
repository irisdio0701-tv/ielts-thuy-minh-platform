"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function MockTestStartButton({ mockTestId }: { mockTestId: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<"idle" | "starting" | "error">("idle");
  const [message, setMessage] = useState("");

  async function start() {
    setStatus("starting");
    setMessage("");
    const response = await fetch("/api/mock-test/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mockTestId }),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload?.ok) {
      setStatus("error");
      setMessage(payload?.error?.message || "Unable to start this mock test.");
      return;
    }
    router.push(`/mock-test/session/${payload.data.sessionId}`);
  }

  return (
    <div>
      <button className="button" type="button" onClick={start} disabled={status === "starting"}>
        {status === "starting" ? "Starting..." : "Start or Resume Test"}
      </button>
      {message ? <p className="form-error">{message}</p> : null}
    </div>
  );
}
