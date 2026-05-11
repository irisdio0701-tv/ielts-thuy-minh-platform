import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  deploymentEnvironmentVariables,
  getProductionReadinessStatus,
  storageStrategy,
} from "@/modules/production/readiness";
import { getServerRole } from "@/lib/auth/serverRole";

function readReport<T>(relativePath: string, fallback: T): T {
  try {
    return JSON.parse(readFileSync(join(process.cwd(), relativePath), "utf8")) as T;
  } catch {
    return fallback;
  }
}

function readTextReport(relativePath: string) {
  try {
    return readFileSync(join(process.cwd(), relativePath), "utf8");
  } catch {
    return "";
  }
}

function countFromReport(markdown: string, label: string) {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = markdown.match(new RegExp(`(?:^|\\n)(?:-\\s*)?${escaped}:\\s*(\\d+)`, "iu"));
  return match ? Number(match[1]) : 0;
}

const authSecretGenerateCommand = `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`;

function badge(value: string) {
  const cls =
    value.includes("configured") || value.includes("passed") || value.includes("valid") || value.includes("available")
      ? "green"
      : value.includes("required") || value.includes("not_yet") || value.includes("missing")
        ? "amber"
        : "";
  return <span className={"badge " + cls}>{value.replaceAll("_", " ")}</span>;
}

function formatValue(value: unknown) {
  if (Array.isArray(value)) return value.length ? value.join(", ") : "None";
  if (value && typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
}

export default function ProductionReadinessPage() {
  const role = getServerRole();
  if (!["admin", "super_admin"].includes(role)) {
    return (
      <section className="panel">
        <p className="kicker">Access blocked</p>
        <h1>Production readiness is restricted.</h1>
        <p>Only admin users can inspect deployment, credential, storage, monitoring, and release diagnostics.</p>
      </section>
    );
  }

  const status = getProductionReadinessStatus();
  const release = readReport<any>("reports/release/final-release-report.json", {});
  const config = readReport<any>("reports/production-readiness/config-audit.json", {});
  const storage = readReport<any>("reports/storage-production/storage-audit.json", {});
  const monitoring = readReport<any>("reports/monitoring/event-coverage.json", {});
  const e2e = readReport<any>("reports/e2e/summary.json", {});
  const contentQaSummary = readTextReport("reports/ielts-content-qa/summary.md");
  const contentQaUplift = readReport<any>("reports/ielts-content-qa/content-qa-uplift.json", {});
  const totalAudited = contentQaSummary.match(/Total questions\/tasks audited:\s*(\d+)/iu)?.[1] || "unknown";
  const listening = readReport<any>("reports/listening-production/listening-audit.json", {});
  const decisionMatrix = release.decisionMatrix || config.decisionMatrix || monitoring.decisionMatrix || storage.decisionMatrix || {};
  const headline = [
    ["Build", status.build_status],
    ["Database", status.database_status],
    ["Authentication", status.auth_status],
    ["Storage", status.storage_status],
    ["Monitoring", status.monitoring_status],
    ["Payment", status.payment_status],
  ];

  const contentMetrics = [
    ["Concrete Listening audio", status.rendered_listening_audio_count, `${status.missing_audio_count} missing`],
    ["Listening manifest", status.listening_audio_manifest_count, "linked records"],
    ["Published questions", status.published_question_count, status.question_bank_status],
    ["Blocked questions", status.blocked_question_count, "blocked by strict publish gates"],
  ];

  return (
    <>
      <section className="page-hero">
        <p className="kicker">Production Readiness</p>
        <h1>Deployment readiness checklist</h1>
        <p>
          Prepare environment, database, storage, monitoring, backup, content review, security, and release gates before
          real deployment. Payment is intentionally excluded.
        </p>
      </section>

      <section className="grid grid-3">
        <article className="metric-card">
          <p className="kicker">Local checks</p>
          <h3>{badge(release.localChecksPassed ? "passed" : "not_yet_passed")}</h3>
          <p>Local checks passing is not the same as production readiness.</p>
        </article>
        <article className="metric-card">
          <p className="kicker">Beta readiness</p>
          <h3>{badge(release.betaReady ? "passed" : "not_yet_ready")}</h3>
          <p>Beta can remain true while credentials or human review still block production.</p>
        </article>
        <article className="metric-card">
          <p className="kicker">Production mode</p>
          <h3>{badge(decisionMatrix.productionMode || release.productionMode || "beta")}</h3>
          <p>Mode controls which launch blockers are required, disabled, or warning-only.</p>
        </article>
        <article className="metric-card">
          <p className="kicker">Production readiness</p>
          <h3>{badge(release.productionReady ? "passed" : "missing_required_gates")}</h3>
          <p>Requires strong auth secrets, storage policy, monitoring, and content/audio QA approval.</p>
        </article>
        <article className="metric-card">
          <p className="kicker">Content QA gate</p>
          <h3>{badge(contentQaUplift.scoreEvidence?.eligibleForContentQaScore85 ? "gated" : release.contentQaBlocked ? "blocked" : "passed")}</h3>
          <p>{release.contentQaBypassed ? "Beta policy bypass is active; production remains false." : `Learner-ready blocklist: ${contentQaUplift.after?.learnerReadyBlockedByGate ?? "unknown"} item(s).`}</p>
        </article>
        <article className="metric-card">
          <p className="kicker">Listening audio gate</p>
          <h3>{badge(release.listeningAudioBlocked ? "blocked" : "passed")}</h3>
          <p>Audio must be real, reviewed, and approved before strict production readiness.</p>
        </article>
        <article className="metric-card">
          <p className="kicker">Beta force-publish</p>
          <h3>{badge(release.forcePublished ? "beta_unreviewed_active" : "not_active")}</h3>
          <p>{release.humanReviewSkipped ? "Human review was skipped for beta mode; content is not production-ready." : "No active force-publish state in the latest release report."}</p>
        </article>
        <article className="metric-card">
          <p className="kicker">credentialBlocked</p>
          <h3>{badge(release.credentialBlocked ? "missing_required_gates" : "passed")}</h3>
          <p>Production secrets and provider credentials must be real; values are never shown.</p>
        </article>
        <article className="metric-card">
          <p className="kicker">storageBlocked</p>
          <h3>{badge(release.storageBlocked ? "missing_required_gates" : "passed")}</h3>
          <p>Speaking binary upload remains safely blocked until storage is configured.</p>
        </article>
        <article className="metric-card">
          <p className="kicker">monitoringBlocked</p>
          <h3>{badge(release.monitoringBlocked ? "missing_required_gates" : "passed")}</h3>
          <p>External monitoring sink is required for full production operations.</p>
        </article>
        <article className="metric-card">
          <p className="kicker">contentQaBlocked</p>
          <h3>{badge(release.contentQaBlocked ? "required_review" : "passed")}</h3>
          <p>Human review and content QA gates decide learner-ready visibility.</p>
        </article>
        <article className="metric-card">
          <p className="kicker">humanReviewBlocked</p>
          <h3>{badge(release.humanReviewBlocked ? "required_review" : "passed")}</h3>
          <p>Needs-review content can stay beta/admin-only but not production-ready.</p>
        </article>
        <article className="metric-card">
          <p className="kicker">audioApprovalBlocked</p>
          <h3>{badge(release.listeningAudioBlocked ? "required_review" : "passed")}</h3>
          <p>Listening audio must be rendered, reviewed, and approved before strict release.</p>
        </article>
        <article className="metric-card">
          <p className="kicker">strictMockBlocked</p>
          <h3>{badge(release.strictMockBlocked ? "missing_required_gates" : "passed")}</h3>
          <p>Strict learner-ready mock requirement follows ALLOW_NO_STRICT_MOCKS_PRODUCTION.</p>
        </article>
        {headline.map(([label, value]) => (
          <article className="metric-card" key={label}>
            <p className="kicker">{label}</p>
            <h3>{badge(String(value))}</h3>
          </article>
        ))}
      </section>

      <section className="grid grid-4">
        <article className="metric-card">
          <p className="kicker">AUTH_SECRET</p>
          <h3>{badge(config.authSecret?.strong ? "strong" : config.authSecret?.present ? "weak" : "missing")}</h3>
          <p>No secret value is displayed. Deployment gate score: {config.deploymentReadinessInfrastructureScore ?? "unknown"}/10. Generate with: <code>{authSecretGenerateCommand}</code></p>
        </article>
        <article className="metric-card">
          <p className="kicker">Storage</p>
          <h3>{badge(storage.storageConfigured ? "configured" : "missing")}</h3>
          <p>{storage.binaryUploadSafelyBlocked ? "Speaking binary upload is safely blocked; text fallback remains available." : "Review upload gate before enabling binary Speaking upload."}</p>
        </article>
        <article className="metric-card">
          <p className="kicker">Monitoring</p>
          <h3>{badge(monitoring.missingCount ? "coverage_missing" : "event_coverage_available")}</h3>
          <p>{monitoring.externalSinkConfigured ? "External sink configured." : "External monitoring sink missing; DB/report audit remains available."}</p>
        </article>
        <article className="metric-card">
          <p className="kicker">E2E</p>
          <h3>{badge(e2e.status === "pass" ? "passed" : "not_yet_passed")}</h3>
          <p>{e2e.total ? `${e2e.passed || 0}/${e2e.total} browser tests passed.` : "Run npm run test:e2e for current browser evidence."}</p>
        </article>
      </section>

      <section className="grid grid-2">
        <article className="panel">
          <h2>Production decision matrix</h2>
          <ul>
            <li>PRODUCTION_MODE: {decisionMatrix.productionMode || release.productionMode || "beta"}</li>
            <li>LISTENING_AUDIO_REQUIRED: {String(decisionMatrix.listeningAudioRequired ?? "unknown")}</li>
            <li>SPEAKING_AUDIO_UPLOAD_REQUIRED: {String(decisionMatrix.speakingAudioUploadRequired ?? "unknown")}</li>
            <li>EXTERNAL_MONITORING_REQUIRED: {String(decisionMatrix.externalMonitoringRequired ?? "unknown")}</li>
            <li>ALLOW_NO_STRICT_MOCKS_PRODUCTION: {String(decisionMatrix.allowNoStrictMocksProduction ?? "unknown")}</li>
            <li>REQUIRE_HUMAN_REVIEW: {String(decisionMatrix.requireHumanReview ?? "unknown")}</li>
          </ul>
          <p>Disabled features must stay hidden or safely blocked from learner-ready surfaces. No secret values are displayed.</p>
        </article>
        <article className="panel">
          <h2>Production blockers and next actions</h2>
          <p><strong>Local checks passed</strong> means commands/build/tests passed locally. Full production readiness also requires real production credentials, storage, observability, and reviewed content/audio.</p>
          <ul>
            {(release.blockers?.length ? release.blockers : ["No release blockers recorded in the latest report."]).map((item: string) => <li key={item}>{item}</li>)}
          </ul>
          <h3>Warnings</h3>
          <ul>
            {(release.warnings?.length ? release.warnings : ["No warnings recorded in the latest report."]).map((item: string) => <li key={item}>{item}</li>)}
          </ul>
        </article>
        <article className="panel">
          <h2>Content and Listening QA</h2>
          <ul>
            <li>Content audited: {totalAudited}</li>
            <li>Critical QA items: {countFromReport(contentQaSummary, "critical")}</li>
            <li>Needs human review: {countFromReport(contentQaSummary, "needs_human_review")}</li>
            <li>Critical learner-ready after uplift: {contentQaUplift.after?.criticalLearnerReady ?? "unknown"}</li>
            <li>Blocked by learner-ready QA gate: {contentQaUplift.after?.learnerReadyBlockedByGate ?? "unknown"}</li>
            <li>Listening learner-ready: {listening.counts?.learnerReady ?? "unknown"}</li>
            <li>Listening approved audio: {listening.counts?.approved ?? "unknown"}</li>
          </ul>
        </article>
      </section>

      <section className="grid grid-4">
        {contentMetrics.map(([label, value, detail]) => (
          <article className="metric-card" key={label}>
            <p className="kicker">{label}</p>
            <h2>{value}</h2>
            <p>{detail}</p>
          </article>
        ))}
      </section>

      <section className="panel">
        <h2>Environment variable checklist</h2>
        <p>Configure these values in the hosting provider or secret manager. Never expose server secrets to the browser.</p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Variable</th>
                <th>Scope</th>
              </tr>
            </thead>
            <tbody>
              {deploymentEnvironmentVariables.map((key) => (
                <tr key={key}>
                  <td>{key}</td>
                  <td>{key.startsWith("NEXT_PUBLIC") ? "Browser-safe public value" : "Server-only secret/config"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid grid-2">
        <article className="panel">
          <h2>Storage strategy</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Asset</th>
                  <th>Policy</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(storageStrategy).map(([key, value]) => (
                  <tr key={key}>
                    <td>{key.replaceAll("_", " ")}</td>
                    <td>{value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        <article className="panel">
          <h2>Operational diagnostics</h2>
          <p>Detailed values are safe for admin review. Public health endpoints expose only counts unless a secret is supplied.</p>
          <pre>{formatValue(status)}</pre>
        </article>
      </section>
    </>
  );
}
