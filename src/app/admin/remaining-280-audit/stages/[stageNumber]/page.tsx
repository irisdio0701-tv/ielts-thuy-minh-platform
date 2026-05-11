import { notFound } from "next/navigation";
import { RemainingAuditHero } from "@/components/Remaining280AuditCards";
import { getPersistedRemaining280Stage } from "@/modules/remaining-audit/remainingAuditDb";

export default async function Page({ params }: { params: { stageNumber: string } }) {
  const record = await getPersistedRemaining280Stage(Number(params.stageNumber));
  if (!record) notFound();
  return (
    <>
      <RemainingAuditHero title={`Stage ${record.stage}: ${record.title}`} description={`Audit status: ${record.audit_status}. Completion estimate: ${record.completion_percent}%.`} />
      <section className="grid grid-2">
        <div className="panel"><p className="kicker">Evidence</p><h2>{record.audit_status}</h2><ul>{record.evidence_files_or_routes.length ? record.evidence_files_or_routes.map((item) => <li key={item}>{item}</li>) : <li>No meaningful implementation evidence found.</li>}</ul></div>
        <div className="panel"><p className="kicker">Next action</p><p>{record.next_action}</p><p><strong>Blocker:</strong> {record.blockers || "None recorded, but pass still requires full acceptance evidence."}</p><p><strong>Risk:</strong> {record.risk_level}</p></div>
      </section>
      <section className="grid grid-2" style={{ marginTop: 18 }}>
        <div className="panel"><h2>Expected deliverables</h2><ul>{record.expected_deliverables.length ? record.expected_deliverables.map((item) => <li key={item}>{item}</li>) : <li>No persisted deliverable list is attached yet.</li>}</ul></div>
        <div className="panel"><h2>Acceptance criteria</h2><ul>{record.acceptance_criteria.length ? record.acceptance_criteria.map((item) => <li key={item}>{item}</li>) : <li>No persisted acceptance criteria list is attached yet.</li>}</ul></div>
      </section>
    </>
  );
}
