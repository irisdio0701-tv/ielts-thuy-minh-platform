import fs from "node:fs";
import path from "node:path";

type LightweightAuditReport = {
  generatedAt: string;
  totalAudited: number;
  byStatus: Record<string, number>;
  bySeverity: Record<string, number>;
  bySkill: Record<string, number>;
  topIssues: Record<string, number>;
  criticalPreview: string[];
  recommendationsPreview: string[];
};

function readTextIfExists(filePath: string) {
  return fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf8") : "";
}

function parseSectionCounts(markdown: string, heading: string) {
  const lines = markdown.split(/\r?\n/u);
  const start = lines.findIndex((line) => line.trim() === heading);
  const counts: Record<string, number> = {};
  if (start < 0) return counts;
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith("## ")) break;
    const match = line.match(/^-\s+(.+?):\s+([0-9,]+)/u);
    if (match) counts[match[1]] = Number(match[2].replace(/,/g, ""));
  }
  return counts;
}

function parseGeneratedAt(markdown: string) {
  return markdown.match(/Generated at:\s*(.+)/u)?.[1]?.trim() ?? "Not generated";
}

function parseTotal(markdown: string) {
  return Number(markdown.match(/Total questions\/tasks audited:\s*([0-9,]+)/u)?.[1]?.replace(/,/g, "") ?? 0);
}

function previewBullets(markdown: string, limit = 30) {
  return markdown
    .split(/\r?\n/u)
    .filter((line) => line.startsWith("- "))
    .slice(0, limit)
    .map((line) => line.slice(2));
}

function readAuditReport(): LightweightAuditReport | null {
  const qaRoot = path.join(process.cwd(), "reports", "ielts-content-qa");
  const summaryPath = path.join(qaRoot, "summary.md");
  const summary = readTextIfExists(summaryPath);
  if (!summary) return null;
  return {
    generatedAt: parseGeneratedAt(summary),
    totalAudited: parseTotal(summary),
    byStatus: parseSectionCounts(summary, "## QA status counts"),
    bySeverity: parseSectionCounts(summary, "## Severity counts"),
    bySkill: parseSectionCounts(summary, "## Skill distribution"),
    topIssues: parseSectionCounts(summary, "## Top issue categories"),
    criticalPreview: previewBullets(readTextIfExists(path.join(qaRoot, "critical-issues.md")), 25),
    recommendationsPreview: previewBullets(readTextIfExists(path.join(qaRoot, "fix-recommendations.md")), 25),
  };
}

function topEntries(record: Record<string, number> | undefined, limit = 8) {
  return Object.entries(record ?? {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);
}

export default function IELTSContentAuditPage() {
  const report = readAuditReport();
  if (!report) {
    return (
      <main className="audit-page-shell">
        <section className="audit-hero-card">
          <p className="eyebrow">IELTS CONTENT AUDIT</p>
          <h1>Audit report is not available yet</h1>
          <p>Run <code>npm run audit:ielts-content</code> to generate reports/ielts-content-qa/summary.md.</p>
        </section>
      </main>
    );
  }

  return (
    <main className="audit-page-shell">
      <section className="audit-hero-card">
        <p className="eyebrow">IELTS CONTENT AUDIT</p>
        <h1>IELTS-style content safety center</h1>
        <p>
          This page intentionally reads lightweight QA summaries only. The full per-question reports are stored on disk for admin export, but they are too large to load during page render.
        </p>
        <div className="audit-meta-grid">
          <div><strong>{report.totalAudited.toLocaleString()}</strong><span>Total audited</span></div>
          <div><strong>{(report.byStatus.pass ?? 0).toLocaleString()}</strong><span>Pass</span></div>
          <div><strong>{(report.byStatus.needs_human_review ?? 0).toLocaleString()}</strong><span>Needs human review</span></div>
          <div><strong>{(report.byStatus.retire ?? 0).toLocaleString()}</strong><span>Retire/remove</span></div>
        </div>
        <p className="audit-muted">Generated at: {report.generatedAt}</p>
      </section>

      <section className="audit-grid-two">
        <article className="audit-panel">
          <h2>QA status</h2>
          {topEntries(report.byStatus).map(([label, value]) => (
            <div className="audit-row" key={label}><span>{label}</span><strong>{value.toLocaleString()}</strong></div>
          ))}
        </article>
        <article className="audit-panel">
          <h2>Severity</h2>
          {topEntries(report.bySeverity).map(([label, value]) => (
            <div className="audit-row" key={label}><span>{label}</span><strong>{value.toLocaleString()}</strong></div>
          ))}
        </article>
      </section>

      <section className="audit-grid-two">
        <article className="audit-panel">
          <h2>Skill distribution</h2>
          {topEntries(report.bySkill).map(([label, value]) => (
            <div className="audit-row" key={label}><span>{label}</span><strong>{value.toLocaleString()}</strong></div>
          ))}
        </article>
        <article className="audit-panel">
          <h2>Top issue categories</h2>
          <div className="audit-chip-list">
            {topEntries(report.topIssues, 12).map(([label, value]) => (
              <span className="audit-chip" key={label}>{label}: {value.toLocaleString()}</span>
            ))}
          </div>
        </article>
      </section>

      <section className="audit-panel">
        <h2>Critical issue preview</h2>
        <p className="audit-muted">Preview only. Full per-question data is stored in the QA report directory for offline admin review.</p>
        <ul>
          {report.criticalPreview.length ? report.criticalPreview.map((item) => <li key={item}>{item}</li>) : <li>No critical preview rows found.</li>}
        </ul>
      </section>

      <section className="audit-panel">
        <h2>Fix recommendation preview</h2>
        <ul>
          {report.recommendationsPreview.length ? report.recommendationsPreview.map((item) => <li key={item}>{item}</li>) : <li>No recommendation preview rows found.</li>}
        </ul>
      </section>
    </main>
  );
}
