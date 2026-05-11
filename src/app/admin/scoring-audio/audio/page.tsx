import { TrangAnhStageHero, JsonSchemaPanel } from "@/components/TrangAnhExpansionCards";
import { audioItemAnswerKeySchema, getPersistedAudioAnswerKeyRecords } from "@/modules/scoring-audio/scoringAudioDb";

export default async function Page() {
  const records = await getPersistedAudioAnswerKeyRecords(50);
  return (
    <>
      <TrangAnhStageHero
        kicker="Stages 151-200"
        title="Audio rendering and answer-key readiness"
        description="Every persisted audio item must include transcript, timestamp map, correct answer, acceptable answers, visibility policy, QA status, and version before publishing."
      />
      <section className="grid grid-2">
        <JsonSchemaPanel title="Audio item answer-key schema" schema={audioItemAnswerKeySchema} />
        <div className="panel">
          <h2>Persisted audio answer keys</h2>
          <p>{records.length} production records found.</p>
          {records.length === 0 ? <p>No persisted audio answer-key records are available yet. Rendered audio must be stored, verified, and linked to answer keys before publication.</p> : null}
        </div>
      </section>
      <section className="panel" style={{ marginTop: 18 }}>
        <h2>Latest audio answer-key records</h2>
        {records.length > 0 ? <div className="table-wrap"><table><thead><tr><th>Audio</th><th>Question</th><th>Skill</th><th>Visibility</th><th>QA status</th><th>Evidence</th></tr></thead><tbody>{records.map((record) => <tr key={`${record.audio_id}-${record.question_id}`}><td>{record.audio_id}<p>{record.audio_type}</p></td><td>{record.question_id}</td><td>{record.skill}</td><td>{record.storage_visibility}</td><td><span className={record.qa_status === "approved" || record.qa_status === "published" ? "badge green" : "badge amber"}>{record.qa_status}</span></td><td>{record.timestamp_map.length} timestamp entries</td></tr>)}</tbody></table></div> : <p>No records to display.</p>}
      </section>
    </>
  );
}
