import { getContentVerificationQueue } from "@/modules/content/contentVerificationQueue";
import { CONTENT_LIFECYCLE_STATUSES, type ContentLifecycleStatus } from "@/modules/content/contentLifecycle";
import { IELTS_ACADEMIC_STRUCTURE_GUARD } from "@/modules/content/ieltsAcademicIntegrity";
import type { QuestionSkill } from "@/modules/question-bank/ieltsQuestionBank";
import { buildContentQaSummary, reviewDimensions, reviewerChecklist, reviewStatuses } from "@/modules/review/contentReviewSystem";
import { ContentReviewActionButtons } from "@/components/admin/ContentReviewActionButtons";

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function parseSkill(value: string | undefined): QuestionSkill | "all" {
  return value === "listening" || value === "reading" || value === "writing" || value === "speaking" ? value : "all";
}

function parseStatus(value: string | undefined): ContentLifecycleStatus | "all" {
  return CONTENT_LIFECYCLE_STATUSES.includes(value as ContentLifecycleStatus) ? (value as ContentLifecycleStatus) : "all";
}

export default function ContentReviewPage({ searchParams = {} }: { searchParams?: SearchParams }) {
  const summary = buildContentQaSummary();
  const queue = getContentVerificationQueue({
    skill: parseSkill(first(searchParams.skill)),
    status: parseStatus(first(searchParams.status)),
    issue: first(searchParams.issue) || "",
    query: first(searchParams.query) || "",
    limit: 80,
  });

  return (
    <>
      <section className="page-hero">
        <p className="kicker">IELTS Academic Integrity</p>
        <h1>IELTS Content Review Center</h1>
        <p>
          Only verified, source-traceable, evidence-backed IELTS Academic-style practice content can move toward publishing.
          Generated or imported items remain blocked or in review until teacher/admin approval is recorded.
        </p>
      </section>

      <section className="grid grid-4">
        <article className="metric-card"><p className="kicker">Pending Review</p><span className="metric-value">{summary.pending_review.toLocaleString()}</span></article>
        <article className="metric-card"><p className="kicker">Published</p><span className="metric-value">{summary.published}</span></article>
        <article className="metric-card"><p className="kicker">Blocked by Audio</p><span className="metric-value">{summary.blocked_by_missing_audio.toLocaleString()}</span></article>
        <article className="metric-card"><p className="kicker">Publish Threshold</p><span className="metric-value">{summary.minimum_publish_score}</span></article>
      </section>

      <section className="grid grid-4">
        <article className="metric-card"><p className="kicker">Imported Items</p><span className="metric-value">{queue.total.toLocaleString()}</span></article>
        <article className="metric-card"><p className="kicker">Usable for Mock Tests</p><span className="metric-value">{queue.usableForMockTest.toLocaleString()}</span></article>
        <article className="metric-card"><p className="kicker">Blocked</p><span className="metric-value">{queue.blocked.toLocaleString()}</span></article>
        <article className="metric-card"><p className="kicker">Visible Rows</p><span className="metric-value">{queue.filteredCount.toLocaleString()}</span></article>
      </section>

      <section className="grid grid-2">
        <article className="panel"><h2>Review Statuses</h2><ul>{reviewStatuses.map((status) => <li key={status}>{status}</li>)}</ul></article>
        <article className="panel"><h2>Reviewer Checklist</h2><ul>{reviewerChecklist.map((item) => <li key={item}>{item}</li>)}</ul></article>
      </section>

      <section className="panel">
        <h2>Review Dimensions</h2>
        <div className="badge-list">{reviewDimensions.map((dimension) => <span className="badge" key={dimension}>{dimension}</span>)}</div>
      </section>

      <section className="panel">
        <h2>Exam-structure guardrails</h2>
        <div className="grid grid-4">
          {Object.entries(IELTS_ACADEMIC_STRUCTURE_GUARD).map(([skill, guard]) => (
            <article className="metric-card" key={skill}>
              <p className="kicker">{skill}</p>
              <strong>{guard.notes[0]}</strong>
              <p>{guard.notes[1]}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2>Review filters</h2>
        <form className="form-grid" action="/admin/content-review">
          <label>
            Skill
            <select name="skill" defaultValue={first(searchParams.skill) || "all"}>
              <option value="all">All skills</option>
              <option value="listening">Listening</option>
              <option value="reading">Reading</option>
              <option value="writing">Writing</option>
              <option value="speaking">Speaking</option>
            </select>
          </label>
          <label>
            Status
            <select name="status" defaultValue={first(searchParams.status) || "all"}>
              <option value="all">All statuses</option>
              <option value="blocked">Blocked</option>
              <option value="needs_review">Needs review</option>
              <option value="teacher_verified">Teacher verified</option>
              <option value="student_ready">Student ready</option>
              <option value="published">Published</option>
            </select>
          </label>
          <label>
            Risk / missing field
            <input name="issue" defaultValue={first(searchParams.issue) || ""} placeholder="missing audio, evidence, copyright..." />
          </label>
          <label>
            Search
            <input name="query" defaultValue={first(searchParams.query) || ""} placeholder="question ID, topic, source pack..." />
          </label>
          <button className="primary-button" type="submit">Filter Review Queue</button>
        </form>
      </section>

      <section className="panel">
        <h2>Top blocking reasons</h2>
        <div className="badge-list">
          {queue.topIssues.map((issue) => (
            <span className="badge red" key={issue.reason}>{issue.count.toLocaleString()} - {issue.reason}</span>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2>Question review queue</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Skill</th>
                <th>Type</th>
                <th>Status</th>
                <th>Quality</th>
                <th>Source</th>
                <th>Blocking reasons / warnings</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {queue.rows.map((row) => (
                <tr key={row.id}>
                  <td><strong>{row.id}</strong></td>
                  <td>{row.skillLabel}</td>
                  <td>{row.typeLabel || row.type}</td>
                  <td>
                    <span className={row.status === "blocked" ? "badge red" : row.status === "needs_review" ? "badge amber" : "badge green"}>
                      {row.status}
                    </span>
                  </td>
                  <td>{row.qualityScore}</td>
                  <td>{row.sourcePack || "missing source"}</td>
                  <td>
                    {[...row.blockingReasons, ...row.warnings].slice(0, 4).map((reason) => (
                      <p key={reason}>{reason}</p>
                    ))}
                  </td>
                  <td><ContentReviewActionButtons questionId={row.id} status={row.status} /></td>
                </tr>
              ))}
              {!queue.rows.length ? (
                <tr><td colSpan={8}>No content matches the current filters.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
