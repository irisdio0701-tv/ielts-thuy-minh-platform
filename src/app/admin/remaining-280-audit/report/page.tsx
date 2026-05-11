import { RemainingAuditHero, RemainingAuditTable } from "@/components/Remaining280AuditCards";
import { getPersistedRemaining280Summary } from "@/modules/remaining-audit/remainingAuditDb";

export default async function Page() {
  const summary = await getPersistedRemaining280Summary();
  return (
    <>
      <RemainingAuditHero title="Remaining 280 audit report" description="Full stage-by-stage report generated from persisted project evidence scans." />
      <section className="grid grid-3">{Object.entries(summary.summary).map(([status, count]) => <div className="metric-card" key={status}><p>{status}</p><div className="metric-value">{count}</div></div>)}</section>
      <section className="panel" style={{ marginTop: 18 }}>{summary.records.length ? <RemainingAuditTable records={summary.records} /> : <p>No persisted remaining-stage audit records are available yet.</p>}</section>
    </>
  );
}
