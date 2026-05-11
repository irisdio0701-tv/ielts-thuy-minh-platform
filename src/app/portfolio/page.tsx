import { PageHero } from "@/components/PageHero";
import { getEvidenceCenterView } from "@/modules/evidence/evidenceDb";

export default async function PortfolioPage() {
  const view = await getEvidenceCenterView();
  const recentWork = [...view.writingSubmissions, ...view.speakingSubmissions].slice(0, 6);

  return (
    <>
      <PageHero
        kicker="Stage 36"
        title="Student portfolio and evidence report"
        description="Writing samples, Speaking recordings, teacher feedback, private artifacts, and progress evidence are loaded from student-owned records."
        aside={<p>Private artifacts require signed URLs before sharing outside the platform.</p>}
      />
      <section className="grid grid-3" style={{ marginTop: 18 }}>
        <div className="card"><p className="kicker">Artifacts</p><h2>{view.artifacts.length}</h2></div>
        <div className="card"><p className="kicker">Recent submissions</p><h2>{recentWork.length}</h2></div>
        <div className="card"><p className="kicker">Visible feedback</p><h2>{view.feedback.length}</h2></div>
      </section>
      <section className="panel" style={{ marginTop: 18 }}>
        <p className="kicker">Portfolio artifacts</p>
        <h2>Your saved evidence</h2>
        {view.artifacts.length ? (
          <div className="grid grid-2">
            {view.artifacts.map((artifact) => (
              <div className="card" key={artifact.id}>
                <span className="badge blue">{artifact.artifactType}</span>
                <h3>{artifact.title}</h3>
                <p>Privacy: {artifact.privacy}</p>
              </div>
            ))}
          </div>
        ) : (
          <p>No portfolio artifacts are stored yet. Reviewed work and private evidence will appear here after submission or teacher upload.</p>
        )}
      </section>
    </>
  );
}
