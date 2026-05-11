import { getEnterpriseOperationsSummary } from "@/modules/ops/productionOpsDb";

type EnterpriseFocus = "bi" | "enterprise" | "integrations" | "integrity" | "localisation" | "marketplace" | "mobile" | "partners";

function focusTitle(focus: EnterpriseFocus) {
  const titles: Record<EnterpriseFocus, string> = {
    bi: "Warehouse and reporting evidence",
    enterprise: "Governance readiness evidence",
    integrations: "Integration readiness evidence",
    integrity: "Integrity and QA flags",
    localisation: "Localisation governance",
    marketplace: "Teacher economy safeguards",
    mobile: "Mobile readiness controls",
    partners: "Partner centre controls",
  };
  return titles[focus];
}

export async function EnterpriseReadinessPanel({ focus }: { focus: EnterpriseFocus }) {
  const summary = await getEnterpriseOperationsSummary();
  const facts = summary.warehouseFacts;
  const integrations = summary.integrations;
  const flags = summary.integrityFlags;
  const governance = summary.governance;

  return (
    <>
      <section className="grid grid-3" style={{ marginTop: 18 }}>
        {facts.slice(0, 6).map((fact) => (
          <div className="card" key={fact.label}>
            <p className="kicker">{fact.label}</p>
            <h2>{fact.value}</h2>
          </div>
        ))}
      </section>
      <section className="grid grid-2" style={{ marginTop: 18 }}>
        <div className="panel">
          <p className="kicker">{focusTitle(focus)}</p>
          {focus === "integrity" ? (
            <>
              <h2>{flags.length} content QA flags</h2>
              {flags.length ? <ul>{flags.slice(0, 6).map((flag) => <li key={flag.id}>{flag.priority}: {flag.reason} ({flag.status})</li>)}</ul> : <p>No active integrity flags are stored yet.</p>}
            </>
          ) : focus === "localisation" ? (
            <>
              <h2>{summary.localisation.supportedLocales.join(", ").toUpperCase()}</h2>
              <p>{summary.localisation.note}</p>
            </>
          ) : focus === "integrations" || focus === "partners" || focus === "marketplace" ? (
            <>
              <h2>{integrations.length} integration records</h2>
              {integrations.length ? <ul>{integrations.slice(0, 6).map((item) => <li key={item.partnerName}>{item.partnerName}: {item.status}</li>)}</ul> : <p>No external integration keys are stored yet. Keep partner and marketplace features gated until credentials and audit logs exist.</p>}
            </>
          ) : (
            <>
              <h2>{governance.auditReadiness}</h2>
              <p>SLO evidence: {governance.slo}</p>
              <p>Active integrations: {governance.activeIntegrations}</p>
            </>
          )}
        </div>
        <div className="panel">
          <p className="kicker">Recent operational evidence</p>
          <h2>{governance.recentSystemHealthEvents.length} health events</h2>
          {governance.recentSystemHealthEvents.length ? (
            <ul>{governance.recentSystemHealthEvents.slice(0, 5).map((event) => <li key={event.id}>{event.service}: {event.status} ({event.environment})</li>)}</ul>
          ) : (
            <p>No live health events have been recorded yet. Production monitoring must create these records after deployment.</p>
          )}
        </div>
      </section>
      <section className="panel" style={{ marginTop: 18 }}>
        <p className="kicker">Compliance audit trail</p>
        <h2>{governance.recentComplianceLogs.length} compliance records</h2>
        {governance.recentComplianceLogs.length ? (
          <ul>{governance.recentComplianceLogs.slice(0, 5).map((log) => <li key={`${log.entityType}-${log.entityId}-${log.createdAt}`}>{log.action} on {log.entityType}</li>)}</ul>
        ) : (
          <p>No compliance audit records are stored yet. Sensitive launch actions must write audit logs before production sign-off.</p>
        )}
      </section>
    </>
  );
}
