import { PageHero } from "@/components/PageHero";
import { getEvidenceCenterView } from "@/modules/evidence/evidenceDb";

export default async function CertificatesPage() {
  const view = await getEvidenceCenterView();

  return (
    <>
      <PageHero
        kicker="Stage 37"
        title="IELTS THÙY MINH completion certificates"
        description="Certificates verify course completion only. They never claim an official IELTS score, official band certification, or exam-board partnership."
        aside={<p>Issue and revoke actions require admin audit logs.</p>}
      />
      <section className="panel" style={{ marginTop: 18 }}>
        <p className="kicker">Completion records</p>
        <h2>{view.certificates.length} certificates</h2>
        {view.certificates.length ? (
          <div className="grid grid-2">
            {view.certificates.map((certificate) => (
              <div className="card" key={certificate.id}>
                <span className="badge green">{certificate.status}</span>
                <h3>{certificate.title}</h3>
                <p>Claim type: {certificate.claimType}</p>
                <p>Issued: {certificate.issuedAt || "Not issued yet"}</p>
              </div>
            ))}
          </div>
        ) : (
          <p>No completion certificates have been issued for this account yet.</p>
        )}
      </section>
    </>
  );
}
