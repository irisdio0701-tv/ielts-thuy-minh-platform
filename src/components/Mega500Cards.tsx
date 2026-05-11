import Link from "next/link";
import type { Mega500Domain, Mega500Gate, Mega500Stage } from "@/modules/mega-500/mega500Db";

export function Mega500Hero({ title, description }: { title: string; description: string }) {
  return <section className="page-header"><div className="hero-card"><p className="kicker">Stages 221-720</p><h1>{title}</h1><p>{description}</p><div className="btn-row"><Link className="button" href="/admin/mega-500/domains">Domain queue</Link><Link className="button secondary" href="/admin/mega-500/priority">Priority map</Link><Link className="button secondary" href="/admin/mega-500/stop-conditions">Stop conditions</Link></div></div><div className="panel"><p className="kicker">Execution rule</p><h2>Evidence before completion</h2><p>Use persisted completion records only. Roadmap packs are planning references, not proof that a production feature is complete.</p><div className="badge-list"><span className="badge green">Database-backed</span><span className="badge amber">Review required</span><span className="badge">Evidence-gated completion</span></div></div></section>;
}

export function Mega500EmptyState({ message = "No persisted Mega 500 records are available yet." }: { message?: string | null }) {
  return <section className="panel" style={{ marginTop: 18 }}><p className="kicker">Empty state</p><h2>Production evidence is not loaded yet</h2><p>{message}</p><p>Import or create MegaCompletionDomain, MegaCompletionStage, MegaCompletionGate, and MegaCompletionRun records before marking any stage as complete.</p></section>;
}

export function Mega500SummaryCards({ summary }: { summary: { stageCount: number; domainCount: number; p0: number; p1: number; p2: number } }) {
  return <section className="grid grid-4"><div className="metric-card"><p>Persisted stages</p><div className="metric-value">{summary.stageCount}</div><p>Stored in the production completion table.</p></div><div className="metric-card"><p>Domains</p><div className="metric-value">{summary.domainCount}</div><p>Persisted execution lanes.</p></div><div className="metric-card"><p>P0 stages</p><div className="metric-value">{summary.p0}</div><p>Critical maturity gates.</p></div><div className="metric-card"><p>P1/P2 stages</p><div className="metric-value">{summary.p1 + summary.p2}</div><p>Expansion and hardening backlog.</p></div></section>;
}

export function Mega500DomainGrid({ domains }: { domains: Mega500Domain[] }) {
  if (domains.length === 0) return <Mega500EmptyState message="No persisted Mega 500 domains are available yet." />;
  return <section className="grid grid-3">{domains.map((domain) => <Link className="card" href={domain.route} key={domain.domainIndex}><span className={domain.status === "ready_to_start" || domain.status === "active" ? "badge green" : "badge amber"}>{domain.status}</span><h3>{domain.domainIndex}. {domain.domain}</h3><p>Stages {domain.stageStart}-{domain.stageEnd}</p><p>P0: {domain.p0} | P1: {domain.p1} | P2: {domain.p2}</p></Link>)}</section>;
}

export function Mega500StageTable({ stages }: { stages: Mega500Stage[] }) {
  if (stages.length === 0) return <Mega500EmptyState message="No persisted Mega 500 stages are available yet." />;
  return <div className="table-wrap"><table><thead><tr><th>Stage</th><th>Priority</th><th>Title</th><th>Domain</th><th>Acceptance</th></tr></thead><tbody>{stages.map((stage) => <tr key={stage.stage}><td><Link href={`/admin/mega-500/stages/${stage.stage}`}><strong>{stage.stage}</strong></Link></td><td><span className={stage.priority === "P0" ? "badge red" : stage.priority === "P1" ? "badge amber" : "badge"}>{stage.priority}</span></td><td>{stage.title}<p>{stage.purpose}</p></td><td>{stage.domain}</td><td>{stage.acceptance_criteria.length > 0 ? stage.acceptance_criteria.slice(0, 3).join(" | ") : "No acceptance evidence recorded."}</td></tr>)}</tbody></table></div>;
}

export function Mega500GateList({ gates }: { gates: Mega500Gate[] }) {
  if (gates.length === 0) return <Mega500EmptyState message="No persisted Mega 500 gates are available yet." />;
  return <section className="grid grid-2">{gates.map((gate) => <div className="card" key={gate.gate}><span className={gate.stopCondition ? "badge red" : gate.status === "passed" || gate.status === "active" ? "badge green" : "badge amber"}>{gate.status}</span><h3>{gate.gate}</h3><p>{gate.detail}</p></div>)}</section>;
}
