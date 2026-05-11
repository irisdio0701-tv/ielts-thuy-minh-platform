import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import { getListeningLabData } from "@/modules/listening/listeningDb";

export default async function ListeningLabPage() {
  const data = await getListeningLabData();
  const { metrics } = data;

  return (
    <>
      <PageHero
        kicker="Listening Lab"
        title="Listening Audio and Drill Readiness Lab."
        description="Listening practice opens only when audio, transcript, answer key, and review status are connected safely."
        aside={
          <div className="badge-list">
            <span className="badge green">Audio gated</span>
            <span className="badge amber">Transcript required</span>
            <span className="badge blue">Answer key verified</span>
          </div>
        }
      />

      <section className="grid grid-4">
        <article className="metric-card">
          <span>Audio Assets</span>
          <strong>{metrics.audioAssetsTotal.toLocaleString()}</strong>
          <p>{metrics.audioAssetsVerified.toLocaleString()} verified, approved, or published.</p>
        </article>
        <article className="metric-card">
          <span>Manifest Audio</span>
          <strong>{metrics.manifestRenderedFiles.toLocaleString()}</strong>
          <p>Rendered files currently found in the local audio manifest.</p>
        </article>
        <article className="metric-card">
          <span>Missing Audio Links</span>
          <strong>{metrics.listeningQuestionsMissingAudio.toLocaleString()}</strong>
          <p>Persisted Listening questions still blocked by missing audio IDs.</p>
        </article>
        <article className="metric-card">
          <span>Verified Keys</span>
          <strong>{metrics.listeningQuestionsVerifiedAnswerKey.toLocaleString()}</strong>
          <p>Listening questions with teacher/admin verified answer keys.</p>
        </article>
      </section>

      <section className="grid grid-2">
        <article className="panel">
          <h2>Student Listening Flow</h2>
          <p>
            Students can play published audio during practice. Transcripts and answer keys stay hidden until the mode allows review after submission.
          </p>
          <div className="button-row">
            <Link className="button" href="/practice/listening">Start Listening Practice</Link>
            <Link className="button secondary" href="/question-bank?skill=listening">Open Question Bank</Link>
          </div>
        </article>
        <article className="panel">
          <h2>Publish Gate</h2>
          <div className="stack-list">
            {data.publishGate.map((item) => (
              <div className="soft-card" key={item.label}>
                <p className="kicker">{item.label}</p>
                <h3>{item.passed ? "Ready evidence exists" : "Blocked"}</h3>
                <p>{item.detail}</p>
              </div>
            ))}
          </div>
        </article>
      </section>

      <section className="grid grid-2">
        <article className="panel">
          <h2>Runtime QA</h2>
          <div className="grid grid-2">
            <div className="soft-card"><p className="kicker">Manifest entries</p><strong>{metrics.manifestEntries.toLocaleString()}</strong></div>
            <div className="soft-card"><p className="kicker">Needs review</p><strong>{metrics.audioAssetsNeedsReview.toLocaleString()}</strong></div>
            <div className="soft-card"><p className="kicker">Rejected</p><strong>{metrics.audioAssetsRejected.toLocaleString()}</strong></div>
            <div className="soft-card"><p className="kicker">Transcripts</p><strong>{metrics.transcriptRecords.toLocaleString()}</strong></div>
          </div>
        </article>
        <article className="panel">
          <h2>Admin Actions</h2>
          <p>{data.manifestQa.warning}</p>
          <div className="button-row">
            <Link className="button" href="/admin/listening-audio">Manage audio</Link>
            <Link className="button secondary" href="/admin/answer-keys">Review answer keys</Link>
          </div>
        </article>
      </section>

      <section className="panel">
        <div className="section-heading">
          <div>
            <p className="kicker">Recent audio records</p>
            <h2>Latest stored Listening audio assets</h2>
          </div>
          <Link className="button secondary" href="/admin/listening-audio">Open audio QA</Link>
        </div>
        {data.recentAssets.length === 0 ? (
          <p>No persisted audio assets are available yet. Render or upload Listening audio, then verify it before publication.</p>
        ) : (
          <div className="responsive-table">
            <table>
              <thead>
                <tr>
                  <th>Question</th>
                  <th>Status</th>
                  <th>Provider</th>
                  <th>Duration</th>
                  <th>Size</th>
                  <th>Checksum</th>
                  <th>Preview</th>
                </tr>
              </thead>
              <tbody>
                {data.recentAssets.map((asset) => (
                  <tr key={asset.id}>
                    <td>
                      <strong>{asset.questionId ?? "Generic asset"}</strong>
                      <p>Version {asset.version}</p>
                    </td>
                    <td><span className={asset.status === "VERIFIED" || asset.status === "APPROVED" || asset.status === "PUBLISHED" ? "badge green" : "badge amber"}>{asset.status}</span></td>
                    <td>{asset.provider}{asset.providerVoice ? ` / ${asset.providerVoice}` : ""}</td>
                    <td>{asset.durationLabel}</td>
                    <td>{asset.sizeLabel}</td>
                    <td>{asset.checksum ? asset.checksum.slice(0, 12) : "Missing"}</td>
                    <td>
                      {asset.cdnUrl ? <audio controls preload="metadata" src={asset.cdnUrl} style={{ width: 220 }} /> : <span>No URL</span>}
                    </td>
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
