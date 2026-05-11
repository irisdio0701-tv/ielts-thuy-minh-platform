import { AuditGateCards, JsonSchemaPanel, TrangAnhStageHero } from "@/components/TrangAnhExpansionCards";
import { listContentForWorkflow } from "@/modules/review/contentDbWorkflow";
import { evaluateContentPublishGate } from "@/modules/review/publishGate";
import { answerKeyConfidenceSchema, publishGateChecklist } from "@/modules/stages201to220/questionAuditData";
import { getPersistedAnswerKeyConfidenceRecords } from "@/modules/question-audit/questionAuditDb";

export default async function Page() {
  const [content, confidenceRecords] = await Promise.all([
    listContentForWorkflow({ take: 100 }),
    getPersistedAnswerKeyConfidenceRecords(),
  ]);
  const evaluated = content.map((item) => ({ item, gate: evaluateContentPublishGate(item) }));
  const blocked = evaluated.filter((entry) => !entry.gate.canPublish);
  const ready = evaluated.filter((entry) => entry.gate.canPublish);

  return (
    <>
      <TrangAnhStageHero
        kicker="Stage 220"
        title="Final question publish gate certification"
        description="This is the safety lock for questions, answers, explanations, evidence, passages, and audio maps before anything becomes student-visible. Confidence records now come from the persisted audit store when available."
      />

      <section className="grid grid-3">
        <div className="metric-card"><p>Evaluated records</p><div className="metric-value">{evaluated.length}</div><p>Persisted content records checked by the publish gate.</p></div>
        <div className="metric-card"><p>Blocked records</p><div className="metric-value">{blocked.length}</div><p>Publishing is blocked until all strict requirements pass.</p></div>
        <div className="metric-card"><p>Gate-ready records</p><div className="metric-value">{ready.length}</div><p>Records that currently pass all publish requirements.</p></div>
      </section>

      <div style={{ marginTop: 18 }}><AuditGateCards gates={publishGateChecklist} /></div>

      <section className="panel" style={{ marginTop: 18 }}>
        <h2>Strict publish gate evaluation</h2>
        <p>These records are evaluated by the same publish gate used by the admin publish API. A blocked item cannot be published until every blocking requirement is fixed.</p>
        {evaluated.length ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Content ID</th><th>Skill</th><th>Status</th><th>Gate</th><th>Blocking requirements</th></tr></thead>
              <tbody>{evaluated.map(({ item, gate }) => <tr key={item.id}><td>{item.id}</td><td>{item.skill}</td><td>{item.publicationStatus}</td><td>{gate.canPublish ? "Ready" : "Blocked"}</td><td>{gate.blockers.length ? gate.blockers.map((blocker) => blocker.label).join(", ") : "No blockers"}</td></tr>)}</tbody>
            </table>
          </div>
        ) : <p>No persisted content records are available for publish-gate evaluation yet.</p>}
      </section>

      <section className="grid grid-2" style={{ marginTop: 18 }}>
        <JsonSchemaPanel title="Answer-key confidence schema" schema={answerKeyConfidenceSchema} />
        <div className="panel">
          <h2>Confidence records</h2>
          {confidenceRecords.length ? <pre>{JSON.stringify(confidenceRecords, null, 2)}</pre> : <p>No persisted answer-key confidence records are available yet.</p>}
        </div>
      </section>
    </>
  );
}
