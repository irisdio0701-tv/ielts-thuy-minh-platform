import Link from "next/link";
import { AdminStorageUploadPanel } from "@/components/AdminStorageUploadPanel";
import { GoogleIeltsListeningRendererPanel } from "@/components/admin/GoogleIeltsListeningRendererPanel";
import { ListeningAudioQaControls } from "@/components/admin/ListeningAudioQaControls";
import {
  allowedAudioMimeTypes,
  getListeningAudioRuntimeDashboard,
  getListeningQaDashboard,
} from "@/modules/listening/contentSystem";
import { getListeningAudioBatchPlan } from "@/modules/listening/audioBatchPlanner";
import { getListeningAudioReadinessDashboard } from "@/modules/listening/listeningAudioQa";
import { getServerRole } from "@/lib/auth/serverRole";

export const dynamic = "force-dynamic";

export default async function ListeningAudioPage({
  searchParams,
}: {
  searchParams?: { audioStatus?: string; learnerReady?: string; q?: string; page?: string };
}) {
  const role = getServerRole();
  if (role !== "admin" && role !== "super_admin") {
    return (
      <section className="panel">
        <p className="kicker">Restricted admin area</p>
        <h1>Admin audio dashboard is restricted.</h1>
        <p>Only admin users can manage Listening audio generation, approval, rejection, and learner-ready gates.</p>
      </section>
    );
  }
  const qa = getListeningQaDashboard();
  const runtime = getListeningAudioRuntimeDashboard();
  const batchPlan = getListeningAudioBatchPlan({ batchSize: 10000 });
  const readiness = await getListeningAudioReadinessDashboard({
    limit: 50,
    page: Number(searchParams?.page ?? 1),
    audioStatus: searchParams?.audioStatus,
    learnerReady: searchParams?.learnerReady,
    search: searchParams?.q,
  });

  return (
    <>
      <section className="page-hero">
        <p className="kicker">Listening Content</p>
        <h1>Listening Audio Upload and QA</h1>
        <p>
          Upload audio, manage transcripts, link questions, and block publication when audio,
          transcript, or answer keys are missing.
        </p>
      </section>

      <section className="grid grid-4">
        <Link className="metric-card" href="/admin/listening-audio/downloads">
          <span>IELTS Download Folder</span>
          <strong>Open</strong>
          <p>Export and inspect audio copied to D:\THANH BINH THAI\IELTS DOWNLOAD.</p>
        </Link>
        <article className="metric-card">
          <span>Rendered MP3</span>
          <strong>{runtime.audioFileCount.toLocaleString()}</strong>
          <p>OpenAI TTS files currently available locally.</p>
        </article>
        <article className="metric-card">
          <span>Manifest Entries</span>
          <strong>{runtime.manifestEntryCount.toLocaleString()}</strong>
          <p>Questions linked to generated audio metadata.</p>
        </article>
        <article className="metric-card">
          <span>Concrete Missing</span>
          <strong>{qa.audio_missing.toLocaleString()}</strong>
          <p>Remaining concrete preview Listening items without audio.</p>
        </article>
        <article className="metric-card">
          <span>Published Audio</span>
          <strong>{qa.published_audio.toLocaleString()}</strong>
          <p>Published by the AI/rule gate after automated audio QA.</p>
        </article>
        <article className="metric-card">
          <span>Blocked Virtual Audio</span>
          <strong>{qa.blocked_virtual_audio.toLocaleString()}</strong>
          <p>Virtual Listening IDs still require real rendered audio before publication.</p>
        </article>
        <article className="metric-card">
          <span>Automated QA Verified</span>
          <strong>{(qa.automated_qa_verified_audio ?? 0).toLocaleString()}</strong>
          <p>Technical integrity, checksum, transcript, duration, and answer evidence checks passed.</p>
        </article>
        <article className="metric-card">
          <span>Automated QA Issues</span>
          <strong>{(qa.automated_qa_needs_review_audio ?? 0).toLocaleString()}</strong>
          <p>Items that must be repaired before teacher/admin approval.</p>
        </article>
        <article className="metric-card">
          <span>Script Quality Review</span>
          <strong>{(qa.content_quality_needs_review_audio ?? 0).toLocaleString()}</strong>
          <p>Template or weak listening scripts that must be re-rendered with real IELTS context.</p>
        </article>
      </section>

      <section className="grid grid-2">
        <article className="panel">
          <h2>Upload Audio</h2>
          <AdminStorageUploadPanel
            category="listening_audio"
            label="Audio file"
            accept=".mp3,.wav,.m4a,audio/mpeg,audio/wav,audio/mp4"
            version={1}
          />
          <p>Allowed MIME types: {allowedAudioMimeTypes.join(", ")}</p>
          <p>Production uploads must use the signed upload API and object storage/CDN settings.</p>
          <button type="button">Validate Audio</button>
        </article>
        <article className="panel">
          <h2>QA Dashboard</h2>
          <pre>{JSON.stringify(qa, null, 2)}</pre>
        </article>
      </section>

      <GoogleIeltsListeningRendererPanel />

      <section className="panel">
        <div className="split-header">
          <div>
            <p className="kicker">Production audio readiness</p>
            <h2>Listening Section Audio QA</h2>
            <p>
              Generated audio stays in needs_review until an admin approves it.
              Learner-ready Listening requires approved audio and an audio URL.
            </p>
          </div>
          <article className="metric-card compact">
            <span>TTS Config</span>
            <strong>{readiness.ttsConfigured ? "Ready" : "Missing"}</strong>
            <p>{readiness.ttsConfigured ? "Admin generation can call the configured provider." : "TTS is not configured. Add the required environment variable to generate audio."}</p>
          </article>
        </div>
        <div className="grid grid-4">
          <article className="metric-card"><span>Total Listening sections</span><strong>{readiness.counts.total}</strong><p>Real persisted Listening sections inspected.</p></article>
          <article className="metric-card"><span>Approved</span><strong>{readiness.counts.approved}</strong><p>Approved by audio QA.</p></article>
          <article className="metric-card"><span>Needs review</span><strong>{readiness.counts.needs_review}</strong><p>Generated but not learner-ready.</p></article>
          <article className="metric-card"><span>Learner-ready</span><strong>{readiness.counts.learnerReady}</strong><p>Approved audio URL exists.</p></article>
        </div>
        <form className="question-bank-toolbar" action="/admin/listening-audio" data-testid="admin-audio-filters">
          <input name="q" defaultValue={readiness.filters.search} placeholder="Search title, section ID, mock test ID..." />
          <select name="audioStatus" defaultValue={readiness.filters.audioStatus} aria-label="Audio status filter">
            <option value="all">All audio statuses</option>
            <option value="missing">missing</option>
            <option value="generated">generated</option>
            <option value="needs_review">needs_review</option>
            <option value="approved">approved</option>
            <option value="rejected">rejected</option>
          </select>
          <select name="learnerReady" defaultValue={readiness.filters.learnerReady} aria-label="Learner-ready filter">
            <option value="all">All readiness</option>
            <option value="yes">Learner-ready only</option>
            <option value="no">Blocked only</option>
          </select>
          <button type="submit">Filter audio</button>
        </form>
        <div className="responsive-table" data-testid="admin-audio-dashboard">
          <table>
            <thead>
              <tr>
                <th>Section</th>
                <th>Status</th>
                <th>Audio</th>
                <th>Script</th>
                <th>Learner-ready</th>
                <th>Version</th>
                <th>Provider</th>
                <th>Generated / reviewed</th>
                <th>Warning</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {readiness.rows.map((row) => (
                <tr key={row.sectionId}>
                  <td>{row.title}<br /><small>{row.sectionId}</small></td>
                  <td>{row.audioStatus}</td>
                  <td>{row.audioUrl ? <audio controls preload="metadata" src={row.audioUrl} style={{ width: 220 }} /> : "No audio URL"}</td>
                  <td>{row.scriptPresent ? "Script/transcript present" : "Missing script/transcript"}</td>
                  <td>{row.learnerReady ? "Yes" : "No"}</td>
                  <td>{row.audioVersion}</td>
                  <td>{row.ttsProvider || "Not recorded"} {row.ttsVoice ? `(${row.ttsVoice})` : ""}</td>
                  <td>{row.generatedAt || "Not generated"}<br />{row.reviewedAt || "Not reviewed"} {row.reviewedBy ? `by ${row.reviewedBy}` : ""}</td>
                  <td>{row.warning || row.blockingReason || (row.learnerReady ? "Ready for learner gate" : "Awaiting QA")}</td>
                  <td>
                    <ListeningAudioQaControls
                      sectionId={row.sectionId}
                      audioUrl={row.audioUrl}
                      canGenerate={row.canGenerate}
                      canApprove={row.canApprove}
                      ttsConfigured={readiness.ttsConfigured}
                      audioStatus={row.audioStatus}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="question-pagination">
          <a className="button secondary" href={`/admin/listening-audio?page=${Math.max(1, readiness.page - 1)}&audioStatus=${readiness.filters.audioStatus}&learnerReady=${readiness.filters.learnerReady}&q=${encodeURIComponent(readiness.filters.search)}`}>Previous</a>
          <span>Page {readiness.page} / {readiness.totalPages} · {readiness.totalFiltered} matching rows</span>
          <a className="button secondary" href={`/admin/listening-audio?page=${Math.min(readiness.totalPages, readiness.page + 1)}&audioStatus=${readiness.filters.audioStatus}&learnerReady=${readiness.filters.learnerReady}&q=${encodeURIComponent(readiness.filters.search)}`}>Next</a>
        </div>
      </section>

      <section className="panel">
        <h2>Missing Audio Batch Plan</h2>
        <p>
          The planner keeps blocked Listening items out of student practice until real audio,
          transcript, and answer keys are verified. Existing MP3 files are preserved.
        </p>
        <div className="grid grid-4">
          <article className="metric-card">
            <span>Blocked Until Audio</span>
            <strong>{batchPlan.blockedUntilRealAudio.toLocaleString()}</strong>
            <p>Listening IDs hidden until real rendered audio exists.</p>
          </article>
          <article className="metric-card">
            <span>Render Batches</span>
            <strong>{batchPlan.batchCount.toLocaleString()}</strong>
            <p>Planned at {batchPlan.batchSize.toLocaleString()} items per batch.</p>
          </article>
          <article className="metric-card">
            <span>Estimated Audio</span>
            <strong>{batchPlan.estimatedAudioMinutes.toLocaleString()} min</strong>
            <p>Planning estimate only; actual TTS duration may vary.</p>
          </article>
          <article className="metric-card">
            <span>Audio Deleted</span>
            <strong>{batchPlan.audioDeleted}</strong>
            <p>Filtering and planning must never delete rendered audio.</p>
          </article>
        </div>
        <div className="responsive-table">
          <table>
            <thead>
              <tr>
                <th>Batch</th>
                <th>Start ID</th>
                <th>End ID</th>
                <th>Items</th>
                <th>Gate</th>
              </tr>
            </thead>
            <tbody>
              {batchPlan.firstTenBatches.map((batch) => (
                <tr key={batch.batchNumber}>
                  <td>{batch.batchNumber}</td>
                  <td>{batch.startQuestionId}</td>
                  <td>{batch.endQuestionId}</td>
                  <td>{batch.count.toLocaleString()}</td>
                  <td>{batch.productionGate}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <h2>Recent Rendered Listening Audio</h2>
        <div className="responsive-table">
          <table>
            <thead>
              <tr>
                <th>Question ID</th>
                <th>Audio Path</th>
                <th>Rendered At</th>
                <th>Preview</th>
              </tr>
            </thead>
            <tbody>
              {runtime.recentAudio.map((audio) => (
                <tr key={audio.questionId}>
                  <td>{audio.questionId}</td>
                  <td>{audio.audioPath}</td>
                  <td>{audio.renderedAt ?? "Not recorded"}</td>
                  <td>
                    <audio controls preload="metadata" src={audio.audioPath} style={{ width: 220 }} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}


