import Link from "next/link";

export type RemainingStageAuditRecord = {
  stage: number;
  priority: string;
  title: string;
  domain: string;
  audit_status: string;
  completion_percent: number;
  evidence_files_or_routes: string[];
  next_action: string;
};

export function RemainingAuditHero({ title, description }: { title: string; description: string }) {
  return <section className="page-header"><div className="hero-card"><p className="kicker">Remaining 280 audit</p><h1>{title}</h1><p>{description}</p><div className="btn-row"><Link className="button" href="/admin/remaining-280-audit/report">Report</Link><Link className="button secondary" href="/admin/remaining-280-audit/tracker">Tracker</Link></div></div><div className="panel"><p className="kicker">Strict audit rule</p><h2>No evidence, no pass</h2><p>Roadmap pages and planning-only cards do not count as completion. A stage needs implementation evidence, permissions, tests or QA checklist, safe wording, and review where relevant.</p></div></section>;
}

export function RemainingAuditSummaryCards({ summary }: { summary: Record<string, number> }) {
  return <section className="grid grid-4"><div className="metric-card"><p>Passed</p><div className="metric-value">{summary.passed}</div><p>Strictly verified stages.</p></div><div className="metric-card"><p>Needs review</p><div className="metric-value">{summary.needs_review}</div><p>Evidence exists but review is required.</p></div><div className="metric-card"><p>Partial</p><div className="metric-value">{summary.partial}</div><p>Some evidence, incomplete.</p></div><div className="metric-card"><p>Blocked/not started</p><div className="metric-value">{summary.blocked + summary.not_started}</div><p>Implementation lane required.</p></div></section>;
}

export function RemainingAuditTable({ records }: { records: RemainingStageAuditRecord[] }) {
  return <div className="table-wrap"><table><thead><tr><th>Stage</th><th>Priority</th><th>Title</th><th>Status</th><th>%</th><th>Evidence</th><th>Next action</th></tr></thead><tbody>{records.map((record) => <tr key={record.stage}><td><Link href={`/admin/remaining-280-audit/stages/${record.stage}`}><strong>{record.stage}</strong></Link></td><td><span className={record.priority === "P0" ? "badge red" : record.priority === "P1" ? "badge amber" : "badge"}>{record.priority}</span></td><td>{record.title}<p>{record.domain}</p></td><td><span className={record.audit_status === "needs_review" ? "badge amber" : record.audit_status === "partial" ? "badge" : record.audit_status === "blocked" ? "badge red" : record.audit_status === "passed" ? "badge green" : "badge"}>{record.audit_status}</span></td><td>{record.completion_percent}</td><td>{record.evidence_files_or_routes.slice(0, 3).join(" | ") || "none"}</td><td>{record.next_action}</td></tr>)}</tbody></table></div>;
}

