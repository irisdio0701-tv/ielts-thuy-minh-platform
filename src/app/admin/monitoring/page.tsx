import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getServerRole } from "@/lib/auth/serverRole";

function readReport<T>(relativePath: string, fallback: T): T {
  try {
    return JSON.parse(readFileSync(join(process.cwd(), relativePath), "utf8")) as T;
  } catch {
    return fallback;
  }
}

function statusBadge(ok: boolean) {
  return <span className={`badge ${ok ? "green" : "amber"}`}>{ok ? "covered" : "needs attention"}</span>;
}

export default function AdminMonitoringPage() {
  const role = getServerRole();
  if (!["admin", "super_admin"].includes(role)) {
    return (
      <section className="panel">
        <p className="kicker">Access blocked</p>
        <h1>Monitoring is restricted.</h1>
        <p>Only admin users can inspect internal audit-event coverage and external monitoring readiness.</p>
      </section>
    );
  }

  const monitoring = readReport<any>("reports/monitoring/event-coverage.json", {});
  const covered = Array.isArray(monitoring.coverage) ? monitoring.coverage.filter((event: any) => event.covered) : [];
  const missing = Array.isArray(monitoring.missing) ? monitoring.missing : [];
  const highRiskMissing = Array.isArray(monitoring.highRiskMissing) ? monitoring.highRiskMissing : [];

  return (
    <>
      <section className="page-hero">
        <p className="kicker">Monitoring</p>
        <h1>Audit-event and observability readiness</h1>
        <p>IELTS-style academic practice material. Not an official IELTS test.</p>
      </section>

      <section className="grid grid-4">
        <article className="metric-card">
          <span>Required events</span>
          <strong>{monitoring.totalRequired ?? "unknown"}</strong>
          <p>Release-critical platform event contract.</p>
        </article>
        <article className="metric-card">
          <span>Covered events</span>
          <strong>{monitoring.coveredCount ?? covered.length}</strong>
          <p>{statusBadge((monitoring.missingCount ?? missing.length) === 0)}</p>
        </article>
        <article className="metric-card">
          <span>High-risk missing</span>
          <strong>{highRiskMissing.length}</strong>
          <p>{highRiskMissing.length ? "Wire these before production." : "No high-risk event gaps reported."}</p>
        </article>
        <article className="metric-card">
          <span>External sink</span>
          <strong>{monitoring.externalSinkConfigured ? "Configured" : "Missing"}</strong>
          <p>Internal DB/report audit remains available; production should add Sentry, Axiom, Datadog, Logtail, or OTEL.</p>
        </article>
      </section>

      <section className="grid grid-2">
        <article className="panel">
          <h2>Covered events</h2>
          <ul>
            {covered.length ? covered.map((event: any) => (
              <li key={event.eventType}>{event.eventType}: {(event.files || []).join(", ") || "covered"}</li>
            )) : <li>Run npm run audit:monitoring to generate current coverage.</li>}
          </ul>
        </article>
        <article className="panel">
          <h2>Missing events</h2>
          <ul>
            {missing.length ? missing.map((event: any) => <li key={event.eventType}>{event.eventType}</li>) : <li>None reported.</li>}
          </ul>
        </article>
      </section>
    </>
  );
}
