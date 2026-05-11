import { PageHero } from "@/components/PageHero";
import { getListeningAudioDownloadDashboard } from "@/modules/listening/audioDownloadExportSystem";

export const dynamic = "force-dynamic";

export default function ListeningAudioDownloadsPage() {
  const dashboard = getListeningAudioDownloadDashboard();
  const summary = dashboard.latestExport;

  return (
    <>
      <PageHero
        kicker="Listening audio downloads"
        title="IELTS audio export folder for THANH BINH THAI."
        description="This page links the platform audio pipeline with the local IELTS DOWNLOAD folder. It separates QA-verified audio from audio that is preserved but still needs review."
        aside={<p>Run the export command after every render batch.</p>}
      />

      <section className="grid grid-4">
        <article className="metric-card">
          <span>Export Status</span>
          <strong>{dashboard.status === "exported" ? "Exported" : "Not Exported"}</strong>
          <p>{dashboard.root}</p>
        </article>
        <article className="metric-card">
          <span>All Audio</span>
          <strong>{(summary?.audioCount || 0).toLocaleString()}</strong>
          <p>Every local Listening MP3 copied for preservation.</p>
        </article>
        <article className="metric-card">
          <span>QA Verified</span>
          <strong>{(summary?.qaVerifiedAudioCount || 0).toLocaleString()}</strong>
          <p>Audio that passed automated content-quality QA.</p>
        </article>
        <article className="metric-card">
          <span>Needs Review</span>
          <strong>{(summary?.needsReviewAudioCount || 0).toLocaleString()}</strong>
          <p>Audio preserved but blocked from student production.</p>
        </article>
      </section>

      <section className="panel">
        <h2>Export Command</h2>
        <p>Run this after each audio render batch:</p>
        <pre>{dashboard.command}</pre>
        <p>{dashboard.policy}</p>
      </section>

      <section className="panel">
        <h2>Next Render Batch</h2>
        {summary?.nextRenderCommand ? (
          <>
            <p>
              Next needs-review question: <strong>{summary.nextRenderQuestionId}</strong>
              {typeof summary.nextRenderStart === "number" ? ` (render start ${summary.nextRenderStart})` : ""}
              {typeof summary.nextRenderLimit === "number" ? `, limit ${summary.nextRenderLimit}` : ""}
            </p>
            <pre>{summary.nextRenderCommand}</pre>
          </>
        ) : (
          <p>No needs-review audio was found in the latest export index.</p>
        )}
      </section>

      <section className="grid grid-2">
        <article className="panel">
          <h2>Latest Export</h2>
          {summary ? (
            <dl className="definition-list">
              <dt>Copied At</dt>
              <dd>{summary.copiedAt}</dd>
              <dt>Destination</dt>
              <dd>{summary.destination}</dd>
              <dt>CSV Index</dt>
              <dd>{summary.indexCsv}</dd>
              <dt>JSON Index</dt>
              <dd>{summary.indexJson}</dd>
              <dt>Handoff</dt>
              <dd>{summary.handoff}</dd>
            </dl>
          ) : (
            <p>No export summary exists yet. Run the export command once to create the IELTS DOWNLOAD folder.</p>
          )}
        </article>
        <article className="panel">
          <h2>New Chat Handoff</h2>
          <p>
            Use the handoff file named <strong>TAO_CODE_TAI_IELTS_AUDIO_HANDOFF.md</strong> in the download folder
            when opening a new chat called <strong>{dashboard.exactNewChatName}</strong>.
          </p>
          <p>
            The handoff preserves source paths, website URL, export policy, and the next commands needed to continue
            rendering Listening audio without deleting any existing files.
          </p>
        </article>
      </section>
    </>
  );
}
