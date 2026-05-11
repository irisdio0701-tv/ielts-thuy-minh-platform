import { MetricCard } from "@/components/Metrics";
import { canEnablePersistedAdvancedStage, getPersistedAdvancedFeatureFlags, getPersistedAdvancedStageCounts, getPersistedAdvancedStages } from "@/modules/advanced/advancedExpansionDb";

function badge(status: string) {
  const cls = status.includes("critical") || status.includes("future") || status.includes("blocked") ? "red" : status.includes("planned") || status.includes("flagged") || status.includes("required") ? "amber" : "green";
  const label = status.replaceAll("_", " ").replaceAll("scaffolded", "workflow ready").replaceAll("scaffold", "workflow");
  return <span className={"badge " + cls}>{label}</span>;
}

function EmptyOperationalPanel({ title, detail }: { title: string; detail: string }) {
  return (
    <article className="card">
      <p className="kicker">Not connected to production data</p>
      <h3>{title}</h3>
      <p>{detail}</p>
    </article>
  );
}

export async function AdvancedOverviewMetrics() {
  const counts = await getPersistedAdvancedStageCounts();
  return (
    <section className="grid grid-4">
      <MetricCard label="Advanced stages" value={counts.total} detail="Persisted stages 21 to 50" />
      <MetricCard label="Ready surfaces" value={counts.ready_scaffold ?? 0} detail="pages/API/schema surfaces" />
      <MetricCard label="Critical risk" value={counts.critical} detail="needs sign-off before launch" />
      <MetricCard label="AI Teacher Beta" value="disabled" detail="Stage 40 stays future-only" />
    </section>
  );
}

export async function AdvancedStageGrid() {
  const stages = await getPersistedAdvancedStages();
  if (!stages.length) return <section className="grid grid-3"><EmptyOperationalPanel title="No persisted advanced stages" detail="AdvancedExpansionStage records must be imported before this roadmap can be treated as production evidence." /></section>;
  return (
    <section className="grid grid-3">
      {stages.map((stage) => (
        <article className="card" key={stage.stage}>
          <p className="kicker">Stage {stage.stage}</p>
          <h3>{stage.title}</h3>
          <div className="badge-list">{badge(stage.status)}{badge(stage.risk)}</div>
          <p>{stage.priority}</p>
          <p>{stage.guardrail}</p>
          <a className="button secondary" href={stage.route}>Open surface</a>
        </article>
      ))}
    </section>
  );
}

export async function AdvancedStageTable() {
  const stages = await getPersistedAdvancedStages();
  if (!stages.length) return <EmptyOperationalPanel title="No persisted advanced stages" detail="AdvancedExpansionStage records must exist before enablement gates are shown." />;
  const gates = await Promise.all(stages.map((stage) => canEnablePersistedAdvancedStage(stage.stage)));
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>Stage</th><th>Title</th><th>Priority</th><th>Status</th><th>Risk</th><th>Modules</th><th>Enable gate</th></tr></thead>
        <tbody>
          {stages.map((stage, index) => {
            const gate = gates[index];
            return <tr key={stage.stage}><td>{stage.stage}</td><td>{stage.title}</td><td>{stage.priority}</td><td>{badge(stage.status)}</td><td>{badge(stage.risk)}</td><td>{stage.modules.join(", ") || "No modules recorded"}</td><td>{gate.allowed ? badge("can enable after QA") : badge(gate.reason)}</td></tr>;
          })}
        </tbody>
      </table>
    </div>
  );
}

export async function AdvancedFeatureFlagsTable() {
  const flags = await getPersistedAdvancedFeatureFlags();
  if (!flags.length) return <EmptyOperationalPanel title="No persisted advanced feature flags" detail="AdvancedFeatureFlag records must be created before advanced features can be enabled." />;
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>Flag</th><th>Stage</th><th>Status</th><th>Note</th></tr></thead>
        <tbody>{flags.map((flag) => <tr key={flag.key}><td>{flag.key}</td><td>{flag.stage}</td><td>{badge(flag.enabled ? "enabled" : "disabled")}</td><td>{flag.note}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

export function AcademyPanel() {
  return (
    <>
      <section className="grid grid-4">
        <MetricCard label="Organisations" value={0} detail="connect organisation database" />
        <MetricCard label="Branches" value={0} detail="connect branch database" />
        <MetricCard label="Courses" value={0} detail="use persisted course records" />
        <MetricCard label="Bookings" value={0} detail="booking storage required" />
      </section>
      <section className="grid grid-2">
        <EmptyOperationalPanel title="Academy operations require live records" detail="Cohorts, assignments, branch operations, and bookings must come from production tables before this surface is enabled." />
        <EmptyOperationalPanel title="No temporary records are shown" detail="This page intentionally avoids temporary cohorts or synthetic booking counts in the production-facing interface." />
      </section>
    </>
  );
}

export function LearningLabsPanel() {
  return (
    <section className="grid grid-3">
      <EmptyOperationalPanel title="Learning labs need persisted records" detail="Labs will appear after course/lab records, permissions, and progress tracking are connected to the database." />
    </section>
  );
}

export function EvidencePanel() {
  return (
    <section className="grid grid-3">
      <EmptyOperationalPanel title="Portfolio evidence storage is not connected" detail="Certificates, portfolio artifacts, community records, and gamification should come from student-owned database records before launch." />
      <EmptyOperationalPanel title="Certificate claims are disabled" detail="No certificate or verification claim is shown until certificate signing and verification storage are implemented." />
    </section>
  );
}

export function EnterprisePanel() {
  return (
    <section className="grid grid-3">
      <EmptyOperationalPanel title="Enterprise governance needs production sources" detail="Integrity flags, warehouse facts, consent records, integrations, localisation, and SLO reports must be backed by real operational records." />
      <EmptyOperationalPanel title="Integrations are not configured" detail="External integrations should be enabled only after credentials, audit logging, and permission boundaries are verified." />
      <EmptyOperationalPanel title="Consent centre requires persistent storage" detail="Privacy preferences are not treated as saved until the consent store is connected." />
    </section>
  );
}


