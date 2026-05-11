import { PageHero } from "@/components/PageHero";
import { readAutoQaBatchApprovalReport } from "@/modules/content/contentBatchApproval";
import { DEFAULT_CONTENT_PUBLISH_MODE, TRUSTED_AUTO_PUBLISH_WARNING } from "@/modules/content/automatedContentQa";
import { BatchPublishControls } from "./BatchPublishControls";

export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default function ContentBatchApprovalCenterPage({ searchParams = {} }: { searchParams?: SearchParams }) {
  const report = readAutoQaBatchApprovalReport();
  const skill = first(searchParams.skill) || "all";
  const risk = first(searchParams.risk) || "all";
  const rows = report.entries
    .filter((entry) => skill === "all" || entry.skill === skill)
    .filter((entry) => risk === "all" || entry.riskLevel === risk)
    .slice(0, 120);

  return (
    <>
      <PageHero
        kicker="Automated QA + Batch Approval"
        title="Content Batch Approval Center"
        description="Low-risk, source-backed IELTS/PTE content can move to ready_for_publish after automated QA. Final live publishing still requires owner/admin batch approval unless trusted auto-publish is explicitly enabled."
        aside={<p>Default mode: {DEFAULT_CONTENT_PUBLISH_MODE}. Unsafe content remains blocked from students.</p>}
      />

      <section className="grid grid-4">
        <article className="metric-card"><p className="kicker">Scanned</p><span className="metric-value">{report.totalScanned.toLocaleString()}</span></article>
        <article className="metric-card"><p className="kicker">Ready for Publish</p><span className="metric-value">{report.readyForPublish.toLocaleString()}</span></article>
        <article className="metric-card"><p className="kicker">Needs Review</p><span className="metric-value">{report.needsReview.toLocaleString()}</span></article>
        <article className="metric-card"><p className="kicker">Blocked</p><span className="metric-value">{report.blocked.toLocaleString()}</span></article>
      </section>

      <section className="panel">
        <h2>Publish mode</h2>
        <div className="badge-list">
          <span className="badge sapphire">Current: {report.publishMode}</span>
          <span className="badge amber">Batch approval required</span>
          <span className="badge red">Trusted auto-publish disabled by default</span>
        </div>
        <p>{report.warning}</p>
        <p>{TRUSTED_AUTO_PUBLISH_WARNING}</p>
      </section>

      <section className="grid grid-4">
        {Object.entries(report.bySkill).map(([name, stats]) => (
          <article className="metric-card" key={name}>
            <p className="kicker">{name}</p>
            <strong>{stats.readyForPublish.toLocaleString()} ready</strong>
            <p>{stats.total.toLocaleString()} scanned; {stats.needsReview.toLocaleString()} review; {stats.blocked.toLocaleString()} blocked.</p>
          </article>
        ))}
      </section>

      <section className="panel">
        <h2>Filters</h2>
        <form className="form-grid" action="/admin/content-batch-approval">
          <label>
            Skill
            <select name="skill" defaultValue={skill}>
              <option value="all">All skills</option>
              <option value="reading">Reading</option>
              <option value="listening">Listening</option>
              <option value="writing">Writing</option>
              <option value="speaking">Speaking</option>
            </select>
          </label>
          <label>
            Risk
            <select name="risk" defaultValue={risk}>
              <option value="all">All risk levels</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </label>
          <button className="primary-button" type="submit">Filter QA Results</button>
        </form>
      </section>

      <section className="panel">
        <h2>Batch publish confirmation text</h2>
        <p className="callout">
          You are about to publish [X] question items that passed automated QA. These items have not been individually reviewed by a human. Are you sure you want to publish this batch?
        </p>
        <BatchPublishControls />
      </section>

      <section className="panel">
        <h2>Automated QA rows</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Skill</th>
                <th>Task type</th>
                <th>Risk</th>
                <th>Status</th>
                <th>Source</th>
                <th>Blocking reasons</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((entry) => (
                <tr key={entry.id}>
                  <td><strong>{entry.id}</strong><p>{entry.questionPreview}</p></td>
                  <td>{entry.skill}</td>
                  <td>{entry.taskType}</td>
                  <td><span className={entry.riskLevel === "low" ? "badge green" : entry.riskLevel === "medium" ? "badge amber" : "badge red"}>{entry.riskLevel} ({entry.riskScore})</span></td>
                  <td>{entry.workflowStatus}</td>
                  <td>{entry.sourceStatus}<br />{entry.sourcePack}</td>
                  <td>{entry.publishBlockReasons.slice(0, 4).join("; ") || "None"}</td>
                </tr>
              ))}
              {!rows.length ? <tr><td colSpan={7}>No items match the current filters.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}


