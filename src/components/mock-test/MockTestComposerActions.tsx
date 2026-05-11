"use client";

import { useState } from "react";

type AdminMockTest = {
  id: string;
  title: string;
  testType: string;
  status: string;
  publishedAt: string | null;
  updatedAt: string | null;
  totalQuestions: number;
  sections: Array<{
    id: string;
    skill: string;
    title: string;
    questionCount: number;
  }>;
  readiness?: {
    canPublish: boolean;
    missing: string[];
    warnings: string[];
  } | null;
};

function describeError(payload: unknown, fallback: string) {
  if (!payload || typeof payload !== "object") return fallback;
  const record = payload as {
    error?: { message?: string };
    details?: { blockers?: string[] };
  };
  const blockers = record.details?.blockers;
  if (blockers?.length) return `${record.error?.message || fallback} ${blockers.slice(0, 3).join(" ")}`;
  return record.error?.message || fallback;
}

export function MockTestComposerActions({
  publishable,
  recentTests,
}: {
  publishable: boolean;
  recentTests: AdminMockTest[];
}) {
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function callAdminAction(endpoint: string, body: Record<string, unknown>, busyLabel: string) {
    setBusy(busyLabel);
    setMessage(null);
    setError(null);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        setError(describeError(payload, "The request could not be completed."));
        return;
      }
      const data = payload?.data as { message?: string } | undefined;
      setMessage(data?.message || "Action completed.");
      window.setTimeout(() => window.location.reload(), 700);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The request failed.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="panel">
      <div className="section-heading">
        <div>
          <p className="kicker">Admin actions</p>
          <h2>Create, validate, and publish mock tests safely</h2>
          <p>
            Draft creation is allowed only when every IELTS section has enough student-ready questions.
            Publishing validates the persisted mock test again, so stale or downgraded content cannot leak to students.
          </p>
        </div>
      </div>

      <div className="form-grid">
        <label>
          Draft title
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Full Academic IELTS Mock Test - May"
          />
        </label>
        <div className="stack-actions">
          <button
            className="button"
            disabled={!publishable || busy !== null}
            onClick={() => callAdminAction("/api/admin/mock-tests/compose-draft", { title }, "draft")}
          >
            {busy === "draft" ? "Creating draft..." : "Create Draft Mock Test"}
          </button>
          {!publishable ? <small>The composer is blocked until all sections have enough student-ready content.</small> : null}
        </div>
      </div>

      {message ? <p className="success-text">{message}</p> : null}
      {error ? <p className="error-text">{error}</p> : null}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Mock test</th>
              <th>Status</th>
              <th>Questions</th>
              <th>Sections</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {recentTests.length ? (
              recentTests.map((test) => (
                <tr key={test.id}>
                  <td>
                    <strong>{test.title}</strong>
                    <br />
                    <small>{test.id}</small>
                  </td>
                  <td>
                    <span className={test.status === "published" ? "badge green" : "badge amber"}>{test.status}</span>
                  </td>
                  <td>{test.totalQuestions}</td>
                  <td>
                    <p>{test.sections.map((section) => `${section.title}: ${section.questionCount}`).join(" | ")}</p>
                    {test.readiness ? (
                      <details>
                        <summary>{test.readiness.canPublish ? "Readiness PASS" : `Readiness blocked (${test.readiness.missing.length})`}</summary>
                        {test.readiness.missing.length ? (
                          <ul>{test.readiness.missing.slice(0, 8).map((item) => <li key={item}>{item}</li>)}</ul>
                        ) : <p>All persisted mock-test publish checks pass.</p>}
                        {test.readiness.warnings.length ? <p>{test.readiness.warnings.join(" ")}</p> : null}
                      </details>
                    ) : null}
                  </td>
                  <td>
                    {test.status === "published" ? (
                      <button
                        className="button secondary"
                        disabled={busy !== null}
                        onClick={() =>
                          callAdminAction("/api/admin/mock-tests/unpublish", { mockTestId: test.id }, `unpublish-${test.id}`)
                        }
                      >
                        {busy === `unpublish-${test.id}` ? "Unpublishing..." : "Unpublish"}
                      </button>
                    ) : (
                      <button
                        className="button"
                        disabled={busy !== null}
                        onClick={() =>
                          callAdminAction("/api/admin/mock-tests/publish", { mockTestId: test.id }, `publish-${test.id}`)
                        }
                      >
                        {busy === `publish-${test.id}` ? "Validating..." : "Publish"}
                      </button>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5}>No persisted mock tests yet. Create a draft after the composer gate passes.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
