import fs from "fs";
import path from "path";
import Link from "next/link";
import { getServerRole } from "@/lib/auth/serverRole";

export const dynamic = "force-dynamic";

type GeneratedReport = {
  dryRun?: boolean;
  selected?: number;
  results?: Array<{
    action?: string;
    mockTestCode?: string;
    mockId?: string;
    title?: string;
    status?: string;
    learnerVisible?: boolean;
    blockers?: string[];
    validation?: { canPublish?: boolean; missing?: string[]; warnings?: string[] } | null;
  }>;
};

type InventoryReport = {
  mockTestCapacity?: { publishableMockCount?: number; draftMockCount?: number; bottleneckSkill?: string; formula?: string };
};

type StagedReport = {
  dryRun?: boolean;
  selected?: number;
  results?: Array<{
    action?: string;
    mockTestCode?: string;
    mockId?: string;
    title?: string;
    status?: string;
    learnerVisible?: boolean;
    blockers?: string[];
    validation?: {
      structurallyComplete?: boolean;
      stagedReady?: boolean;
      strictAcademicReady?: boolean;
      learnerVisibleAllowed?: boolean;
      publishAllowed?: boolean;
      blockers?: string[];
      warnings?: string[];
      moduleStatus?: {
        readingSectionCount?: number;
        listeningSectionCount?: number;
        readingStructure?: string | null;
        needsReadingHumanReview?: boolean;
        pendingTts?: boolean;
      };
    } | null;
  }>;
};

function readJson<T>(fileName: string, fallback: T): T {
  const filePath = path.join(process.cwd(), "reports", "mock-generation", fileName);
  if (!fs.existsSync(filePath)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
  } catch {
    return fallback;
  }
}

export default function AdminMockTestsPage() {
  const role = getServerRole();
  if (role !== "admin" && role !== "super_admin") {
    return (
      <section className="panel">
        <p className="kicker">Restricted admin area</p>
        <h1>Mock-test readiness is restricted.</h1>
        <p>Only admin users can validate, inspect, publish, or unpublish IELTS-style mock tests.</p>
      </section>
    );
  }
  const generated = readJson<GeneratedReport>("generated.json", { results: [] });
  const staged = readJson<StagedReport>("staged-generated.json", { results: [] });
  const inventory = readJson<InventoryReport>("inventory.json", {});
  const rows = generated.results || [];
  const stagedRows = staged.results || [];
  const learnerReady = rows.filter((row) => row.learnerVisible).length;
  const stagedLearnerReady = stagedRows.filter((row) => row.learnerVisible || row.validation?.learnerVisibleAllowed).length;
  const pendingTts = stagedRows.filter((row) => row.validation?.moduleStatus?.pendingTts || row.blockers?.includes("pending_tts")).length;
  const readingReview = stagedRows.filter((row) => row.validation?.moduleStatus?.needsReadingHumanReview || row.blockers?.includes("reading_composite_section_needs_review")).length;
  const ready = rows.filter((row) => row.status === "ready" || row.status === "published").length;
  const needsAudio = rows.filter((row) => row.status === "needs_audio").length;
  const needsQa = rows.filter((row) => row.status === "needs_qa").length;
  const blocked = rows.filter((row) => row.validation && row.validation.canPublish === false).length;

  return (
    <>
      <section className="page-hero">
        <p className="kicker">Admin readiness</p>
        <h1>Generated Academic Mock Tests</h1>
        <p>IELTS-style academic practice material. Not an official IELTS test.</p>
      </section>

      <section className="grid grid-4">
        <article className="metric-card">
          <span>Generated records in latest report</span>
          <strong>{rows.length}</strong>
          <p>Real report-derived count; no fake readiness.</p>
        </article>
        <article className="metric-card">
          <span>Learner-visible</span>
          <strong>{learnerReady}</strong>
          <p>Published and validator-passing only.</p>
        </article>
        <article className="metric-card">
          <span>Staged academic mocks</span>
          <strong>{stagedRows.length}</strong>
          <p>Admin-only staging records; never learner-ready while pending audio or review.</p>
        </article>
        <article className="metric-card">
          <span>Ready / published</span>
          <strong>{ready}</strong>
          <p>Still blocked from learners unless status is published and validator passes.</p>
        </article>
        <article className="metric-card">
          <span>Draft / blocked</span>
          <strong>{rows.length - learnerReady}</strong>
          <p>Needs audio, QA, or human review before learner publication.</p>
        </article>
      </section>

      <section className="panel">
        <div className="split-header">
          <div>
            <h2>Maximum mock capacity</h2>
            <p>{inventory.mockTestCapacity?.formula || "Run npm run mock:inventory to calculate capacity."}</p>
          </div>
          <div className="button-row">
            <Link className="button secondary" href="/admin/listening-audio">Open audio readiness</Link>
            <Link className="button secondary" href="/admin/content-qa">Open content QA</Link>
            <Link className="button secondary" href="/admin/mock-test/composer">Open composer</Link>
          </div>
        </div>
        <div className="grid grid-4">
          <article className="metric-card"><span>Strict publishable capacity</span><strong>{inventory.mockTestCapacity?.publishableMockCount ?? 0}</strong><p>Requires all four skills and validator readiness.</p></article>
          <article className="metric-card"><span>Draft structural capacity</span><strong>{inventory.mockTestCapacity?.draftMockCount ?? 0}</strong><p>Can include needs_audio or needs_qa but remains hidden.</p></article>
          <article className="metric-card"><span>Needs audio</span><strong>{needsAudio}</strong><p>Listening audio is missing or not approved.</p></article>
          <article className="metric-card"><span>Needs QA</span><strong>{needsQa + blocked}</strong><p>Validator/content QA blockers remain.</p></article>
        </div>
      </section>

      <section className="panel">
        <h2>Staged Academic Mocks</h2>
        <p>
          Staged mocks can hold pending Listening TTS and composite Reading review work, but they are not learner-visible
          and cannot be published until strict validation passes.
        </p>
        <div className="grid grid-4">
          <article className="metric-card"><span>Staged total</span><strong>{stagedRows.length}</strong><p>Latest staged generation report.</p></article>
          <article className="metric-card"><span>Pending TTS</span><strong>{pendingTts}</strong><p>Listening audio still needs rendering/admin approval.</p></article>
          <article className="metric-card"><span>Reading review</span><strong>{readingReview}</strong><p>Composite Reading sections need human review.</p></article>
          <article className="metric-card"><span>Staged learner-visible</span><strong>{stagedLearnerReady}</strong><p>Must remain zero until strict publish gate passes.</p></article>
        </div>
        <div className="responsive-table">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Title</th>
                <th>Mode</th>
                <th>Listening</th>
                <th>Reading</th>
                <th>Publish</th>
                <th>Blockers</th>
              </tr>
            </thead>
            <tbody>
              {stagedRows.length ? stagedRows.map((row) => (
                <tr key={row.mockTestCode || row.mockId || row.title}>
                  <td>{row.mockTestCode || "Not recorded"}</td>
                  <td>{row.title || row.mockId || "Untitled staged mock"}</td>
                  <td>staged-academic</td>
                  <td>{row.validation?.moduleStatus?.listeningSectionCount ?? 0} sections · {row.validation?.moduleStatus?.pendingTts ? "pending_tts" : "not pending"}</td>
                  <td>{row.validation?.moduleStatus?.readingSectionCount ?? 0} sections · {row.validation?.moduleStatus?.readingStructure || "unknown"}</td>
                  <td>{row.validation?.publishAllowed ? "Allowed" : "Blocked"} · learner visible: {row.learnerVisible || row.validation?.learnerVisibleAllowed ? "Yes" : "No"}</td>
                  <td>{(row.blockers || row.validation?.blockers || []).join("; ") || "No blocker recorded"}</td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={7}>No staged report yet. Run npm run mock:generate:staged to create one.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <h2>Latest generated mock-test report</h2>
        <div className="responsive-table">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Title</th>
                <th>Status</th>
                <th>Validator</th>
                <th>Learner visible</th>
                <th>Blockers</th>
              </tr>
            </thead>
            <tbody>
              {rows.length ? rows.map((row) => (
                <tr key={row.mockTestCode || row.mockId || row.title}>
                  <td>{row.mockTestCode || "Not recorded"}</td>
                  <td>{row.title || row.mockId || "Untitled mock"}</td>
                  <td>{row.status || row.action || "unknown"}</td>
                  <td>{row.validation?.canPublish ? "Pass" : row.validation ? "Blocked" : "Dry-run only"}</td>
                  <td>{row.learnerVisible ? "Yes" : "No"}</td>
                  <td>{(row.blockers || row.validation?.missing || []).join("; ") || "No blocker recorded"}</td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={6}>No generated report yet. Run npm run mock:generate:max to create one.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
