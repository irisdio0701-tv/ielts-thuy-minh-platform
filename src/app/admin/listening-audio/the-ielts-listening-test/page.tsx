import Link from "next/link";
import { getTheIeltsListeningTestImportSummary } from "@/modules/listening/theIeltsListeningTestImportSystem";

function formatBytes(value: number) {
  if (!value) return "0 MB";
  if (value >= 1024 * 1024 * 1024) return `${(value / 1024 / 1024 / 1024).toFixed(2)} GB`;
  return `${(value / 1024 / 1024).toFixed(2)} MB`;
}

export default function TheIeltsListeningTestImportPage() {
  const { index, report, bank, bySkillQuestions, importedQuestions, readyMedia, pendingMedia } = getTheIeltsListeningTestImportSummary();
  const recent = bank.questions.slice(-12).reverse();
  const sampleListening = index.items.find((item) => item.skill === "listening" && item.studentAudioPath);

  return (
    <>
      <section className="practice-hero">
        <div>
          <p className="kicker">TheIELTSListeningTest Import</p>
          <h1>Title-safe IELTS skill import</h1>
          <p>
            Source folder: <strong>{index.sourceFolder}</strong>. The importer separates Listening,
            Reading, Writing, and Speaking by title so audio lessons are not mixed into the wrong skill.
          </p>
        </div>
        <Link className="button secondary" href="/admin/listening-audio/downloads">
          Back to Audio Downloads
        </Link>
      </section>

      <section className="grid grid-4">
        <article className="card">
          <p className="kicker">Scanned audio</p>
          <h2>{index.totalAudio.toLocaleString()}</h2>
          <p>Files indexed from THANH BINH THAI.</p>
        </article>
        <article className="card">
          <p className="kicker">Processed media</p>
          <h2>{readyMedia.toLocaleString()}</h2>
          <p>Transcribed and converted into practice content.</p>
        </article>
        <article className="card">
          <p className="kicker">Imported questions</p>
          <h2>{importedQuestions.toLocaleString()}</h2>
          <p>Visible through Question Bank and practice pages.</p>
        </article>
        <article className="card">
          <p className="kicker">Pending media</p>
          <h2>{pendingMedia.toLocaleString()}</h2>
          <p>Still waiting for transcription/generation, skip handling, or retry.</p>
        </article>
      </section>

      <section className="grid grid-4">
        {(["listening", "reading", "writing", "speaking"] as const).map((skill) => (
          <article className="card" key={skill}>
            <p className="kicker">{skill}</p>
            <h3>{(index.bySkill?.[skill] || 0).toLocaleString()} media</h3>
            <p>{(bySkillQuestions[skill] || 0).toLocaleString()} generated practice items.</p>
            <Link className="button secondary" href={`/question-bank?skill=${skill}&q=TILT`}>
              View imported {skill}
            </Link>
          </article>
        ))}
      </section>

      <section className="card">
        <p className="kicker">Import policy</p>
        <h2>No skill mixing</h2>
        <p>{index.policy}</p>
        <p>{report?.policy || "Run the importer to create transcripts and IELTS-format questions from the indexed audio."}</p>
        <div className="badge-list">
          <span className="badge sapphire">Listening audio only for Listening titles</span>
          <span className="badge amber">Reading/Writing/Speaking use transcript-derived practice only</span>
          <span className="badge">No fake transcripts</span>
        </div>
      </section>

      {sampleListening ? (
        <section className="card">
          <p className="kicker">Sample imported Listening audio</p>
          <h2>{sampleListening.cleanTitle}</h2>
          <p>{sampleListening.mediaId} - {formatBytes(sampleListening.sizeBytes)} - {sampleListening.durationSeconds ?? "unknown"} seconds</p>
          <audio controls preload="metadata" src={sampleListening.studentAudioPath || undefined} style={{ width: "100%" }} />
        </section>
      ) : null}

      <section className="card">
        <p className="kicker">Recent generated practice items</p>
        <h2>Latest imported questions</h2>
        {recent.length ? (
          <div className="question-grid">
            {recent.map((item) => (
              <article className={`question-card ${item.skill}`} key={item.id}>
                <span className="badge sapphire">{item.skill}</span>
                <h3>{item.typeLabel}</h3>
                <p>{item.question}</p>
                <Link className="button" href={`/question-bank/practice/${encodeURIComponent(item.id)}`}>
                  Start Practice
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <p>No imported questions yet. Start with the scan command, then run a small AI import batch.</p>
        )}
      </section>

      <section className="card">
        <p className="kicker">Commands</p>
        <h2>Run / resume import</h2>
        <pre>{`npm.cmd run import:the-ielts-listening-test -- --scan-only
npm.cmd run import:the-ielts-listening-test -- --limit=10
npm.cmd run import:the-ielts-listening-test -- --all --skill=listening --max-audio-mb=25
npm.cmd run import:the-ielts-listening-test -- --all --max-audio-mb=25`}</pre>
        {report?.failed?.length ? <p>{report.failed.length} items failed and can be retried with <code>--force</code>.</p> : null}
        {report?.skipped?.length ? <p>{report.skipped.length} large items were skipped until audio chunking is available.</p> : null}
      </section>
    </>
  );
}
