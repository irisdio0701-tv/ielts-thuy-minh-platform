import { AuditGateCards, TrangAnhStageHero, StageMatrix, StageSummaryCards } from "@/components/TrangAnhExpansionCards";
import { publishGateChecklist } from "@/modules/stages201to220/questionAuditData";
import { getPersistedQuestionAuditStages } from "@/modules/question-audit/questionAuditDb";

export default async function Page() {
  const stages = await getPersistedQuestionAuditStages();
  const ready = stages.filter((stage) => stage.status.includes("ready") || stage.status.includes("approved") || stage.status.includes("published")).length;

  return (
    <>
      <TrangAnhStageHero
        kicker="Stages 201-220"
        title="Question and answer audit command center"
        description="The question bank has a publish-gate governance layer for required fields, word-level checks, evidence alignment, answer-key confidence, and human review sampling. Persisted audit stages appear here when they are loaded into the production database."
        links={[{ href: "/admin/question-audit/issues", label: "Audit issues" }, { href: "/admin/question-audit/publish-gate", label: "Publish gate" }]}
      />
      <StageSummaryCards total={stages.length} ready={ready} scaffolded={stages.length - ready} label="persisted audit stages" />
      <div style={{ marginTop: 18 }}><AuditGateCards gates={publishGateChecklist} /></div>
      <section className="panel" style={{ marginTop: 18 }}>
        <h2>Persisted audit stage matrix</h2>
        {stages.length ? <StageMatrix stages={stages} /> : <p>No persisted question-audit stages are available yet. Import the stage registry or create audit stages before using this command center as a live tracker.</p>}
      </section>
    </>
  );
}
