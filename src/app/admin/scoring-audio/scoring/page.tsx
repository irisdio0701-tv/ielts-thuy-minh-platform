import { TrangAnhStageHero, JsonSchemaPanel } from "@/components/TrangAnhExpansionCards";
import { getPersistedScoringResultAuditRecords, scoringResultSchema } from "@/modules/scoring-audio/scoringAudioDb";

export default async function Page() {
  const records = await getPersistedScoringResultAuditRecords(50);
  return (
    <>
      <TrangAnhStageHero
        kicker="Stages 101-150"
        title="Advanced scoring readiness"
        description="Scoring outputs must be versioned, explainable, confidence-labelled, and routed to teacher review when uncertainty or rubric risk is present."
      />
      <section className="grid grid-2">
        <JsonSchemaPanel title="Scoring result schema" schema={scoringResultSchema} />
        <div className="panel">
          <h2>Persisted scoring records</h2>
          <p>{records.length} production scoring audit records found.</p>
          {records.length === 0 ? <p>No persisted scoring-result records are available yet. Real scoring results should come from saved attempts, AI scoring logs, and teacher review records.</p> : null}
        </div>
      </section>
      <section className="panel" style={{ marginTop: 18 }}>
        <h2>Latest scoring audit records</h2>
        {records.length > 0 ? <div className="table-wrap"><table><thead><tr><th>Submission</th><th>Skill</th><th>Band</th><th>Confidence</th><th>Engine</th><th>Status</th></tr></thead><tbody>{records.map((record) => <tr key={record.submission_id}><td>{record.submission_id}</td><td>{record.skill}</td><td>{record.estimated_band ?? "Pending"}</td><td>{record.confidence_level}</td><td>{record.engine_name}<p>{record.engine_version}</p></td><td><span className={record.audit_status === "reviewed" || record.audit_status === "finalised" ? "badge green" : "badge amber"}>{record.audit_status}</span></td></tr>)}</tbody></table></div> : <p>No records to display.</p>}
      </section>
    </>
  );
}
