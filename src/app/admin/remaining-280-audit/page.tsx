import { RemainingAuditHero, RemainingAuditSummaryCards, RemainingAuditTable } from "@/components/Remaining280AuditCards";
import { getPersistedRemaining280Summary } from "@/modules/remaining-audit/remainingAuditDb";

export default async function Page() {
  const summary = await getPersistedRemaining280Summary();
  return (
    <>
      <RemainingAuditHero title="Stage 441-720 progress audit" description="Strict audit for the remaining 280 stages. This surface reads persisted audit records and blocks completion claims without evidence." />
      <RemainingAuditSummaryCards summary={summary.summary} />
      <section className="grid grid-2" style={{ marginTop: 18 }}>
        <div className="panel"><h2>Top blockers</h2>{summary.top_blockers.length ? <ul>{summary.top_blockers.map((item) => <li key={item}>{item}</li>)}</ul> : <p>No persisted blockers are available yet.</p>}</div>
        <div className="panel"><h2>Next P0/P1 actions</h2>{summary.highest_priority_next_actions.length ? <ul>{summary.highest_priority_next_actions.slice(0, 8).map((item) => <li key={item.stage}>Stage {item.stage}: {item.title}</li>)}</ul> : <p>No persisted priority actions are available yet.</p>}</div>
      </section>
      <section className="panel" style={{ marginTop: 18 }}>
        <h2>Audit preview</h2>
        {summary.records.length ? <RemainingAuditTable records={summary.records.slice(0, 40)} /> : <p>No persisted remaining-stage audit records are available yet.</p>}
      </section>
    </>
  );
}
