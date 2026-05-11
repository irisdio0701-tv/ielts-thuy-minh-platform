import { PageHero } from "@/components/PageHero";
import { consentDefinitions, getCurrentUserConsentHistory } from "@/modules/privacy/consentDb";

export const dynamic = "force-dynamic";

export default async function ConsentPage() {
  const consent = await getCurrentUserConsentHistory();

  return (
    <>
      <PageHero
        kicker="Privacy Center"
        title="Data privacy and consent controls"
        description="Manage training-data consent, Speaking recording retention, personalised analytics, and support contact preferences."
        aside={<p>Training consent is off by default until a learner explicitly grants it.</p>}
      />

      <section className="grid grid-2">
        {consentDefinitions.map((definition) => {
          const enabled = consent.latest[definition.key] === true;
          return (
            <article className="panel" key={definition.key}>
              <p className="kicker">{enabled ? "Enabled" : "Disabled"}</p>
              <h2>{definition.title}</h2>
              <p>{definition.description}</p>
              <form className="btn-row" action="/api/privacy/consent" method="post">
                <input type="hidden" name="consentKey" value={definition.key} />
                <input type="hidden" name="source" value="privacy_center" />
                <button type="submit" name="consentValue" value="true">Enable</button>
                <button type="submit" name="consentValue" value="false" className="secondary">Disable</button>
              </form>
            </article>
          );
        })}
      </section>

      <section className="panel">
        <h2>Consent History</h2>
        {!consent.userId ? (
          <p className="muted">Sign in to view and manage your privacy consent records.</p>
        ) : consent.history.length === 0 ? (
          <p className="muted">No consent changes have been recorded for this user yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Consent</th>
                  <th>Value</th>
                  <th>Source</th>
                  <th>Recorded</th>
                </tr>
              </thead>
              <tbody>
                {consent.history.map((record) => (
                  <tr key={record.id}>
                    <td>{record.consentKey}</td>
                    <td>{record.consentValue ? "Enabled" : "Disabled"}</td>
                    <td>{record.source}</td>
                    <td>{record.createdAt.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
