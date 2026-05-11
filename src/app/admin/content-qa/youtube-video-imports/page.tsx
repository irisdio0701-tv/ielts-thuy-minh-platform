import Link from "next/link";
import { getYoutubeVideoIeltsImportSummary } from "@/modules/listening/youtubeVideoIeltsImportSystem";
import { getImportedQuestionBankItems, getQuestionReadiness } from "@/modules/question-bank/ieltsQuestionBank";

export const dynamic = "force-dynamic";

function formatCount(value?: number) {
  return (value || 0).toLocaleString();
}

export default function YoutubeVideoImportsPage() {
  const { index, report, bank, processedMedia, bySkillQuestions, importedQuestions, pendingMedia } = getYoutubeVideoIeltsImportSummary();
  const samples = index.items.slice(0, 10);
  const importedQuestionIds = new Set(bank.questions.map((question) => question.id));
  const fullImportedQuestions = getImportedQuestionBankItems().filter((question) => importedQuestionIds.has(question.id));
  const readinessDetails = fullImportedQuestions.map((question) => ({
    question,
    readiness: getQuestionReadiness(question),
  }));
  const readyQuestions = readinessDetails.filter((item) => item.readiness.ready).map((item) => item.question);
  const blockedQuestions = readinessDetails.filter((item) => !item.readiness.ready).map((item) => item.question);
  const recent = readyQuestions.slice(-12).reverse();
  const readinessPercent = importedQuestions ? Math.round((readyQuestions.length / importedQuestions) * 100) : 0;
  const readiness = readinessDetails.reduce((acc, item) => {
    const { question } = item;
    const skill = question.skill;
    acc[skill] ??= { ready: 0, blocked: 0 };
    if (item.readiness.ready) acc[skill].ready += 1;
    else acc[skill].blocked += 1;
    return acc;
  }, {} as Record<string, { ready: number; blocked: number }>);

  return (
    <>
      <section className="practice-hero">
        <div>
          <p className="kicker">YouTube Video IELTS Import</p>
          <h1>Four-skill title-safe import</h1>
          <p>
            This page tracks the three THANH BINH THAI video folders. The importer groups duplicate
            video/audio formats by title, classifies each group into Listening, Reading, Writing, or Speaking,
            then creates IELTS THÙY MINH practice content.
          </p>
        </div>
        <Link className="button secondary" href="/admin/content-qa">
          Back to Content QA
        </Link>
      </section>

      <section className="grid grid-4">
        <article className="card">
          <p className="kicker">Scanned files</p>
          <h2>{formatCount(index.scannedFiles)}</h2>
          <p>Raw media files across all three folders.</p>
        </article>
        <article className="card">
          <p className="kicker">Grouped videos</p>
          <h2>{formatCount(index.groupedMedia)}</h2>
          <p>Duplicate format files collapsed by title/video ID.</p>
        </article>
        <article className="card">
          <p className="kicker">Student-ready</p>
          <h2>{formatCount(readyQuestions.length)}</h2>
          <p>{readinessPercent}% pass the IELTS readiness gate.</p>
        </article>
        <article className="card">
          <p className="kicker">Imported rows</p>
          <h2>{formatCount(importedQuestions)}</h2>
          <p>{formatCount(blockedQuestions.length)} rows are blocked from student practice until reviewed.</p>
        </article>
      </section>

      <section className="card">
        <p className="kicker">Student publishing gate</p>
        <h2>Only IELTS-ready practice is visible to students</h2>
        <p>
          Imported rows are not treated as real IELTS practice automatically. A question becomes student-ready only
          when its prompt, skill, answer key, explanation, and required media/passage/task structure pass the current
          IELTS readiness checks.
        </p>
        <div className="badge-list">
          <span className="badge sapphire">{formatCount(readyQuestions.length)} ready</span>
          <span className="badge amber">{formatCount(blockedQuestions.length)} blocked for QA</span>
          <span className="badge">{formatCount(processedMedia)} processed media groups</span>
        </div>
      </section>

      <section className="grid grid-4">
        {(["listening", "reading", "writing", "speaking"] as const).map((skill) => (
          <article className="card" key={skill}>
            <p className="kicker">{skill}</p>
            <h3>{formatCount(index.bySkill?.[skill])} media groups</h3>
            <p>{formatCount(bySkillQuestions[skill])} imported questions.</p>
            <p><strong>{formatCount(readiness[skill]?.ready)}</strong> student-ready / <strong>{formatCount(readiness[skill]?.blocked)}</strong> blocked for review.</p>
            <Link className="button secondary" href={`/question-bank?skill=${skill}`}>
              View ready {skill}
            </Link>
          </article>
        ))}
      </section>

      <section className="card">
        <p className="kicker">Policy</p>
        <h2>No skill mixing</h2>
        <p>{index.policy}</p>
        <p>
          Listening audio is only attached when a group is classified as Listening. Reading, Writing,
          and Speaking content never receives a listening audio attachment.
        </p>
        <div className="badge-list">
          <span className="badge sapphire">GPT 5.5 content generation</span>
          <span className="badge amber">OpenAI transcription when safe</span>
          <span className="badge">Title/metadata-derived items are blocked from student practice</span>
        </div>
      </section>

      <section className="card">
        <p className="kicker">Current run</p>
        <h2>Import status</h2>
        <p>Pending groups: {formatCount(pendingMedia)}</p>
        <p>Failed groups: {formatCount(report?.failed?.length)}</p>
        {report?.failed?.slice(0, 6).map((item) => (
          <p key={item.mediaId}><strong>{item.mediaId}</strong>: {item.error}</p>
        ))}
      </section>

      <section className="card">
        <p className="kicker">Recent imported practice</p>
        <h2>Latest student-ready questions</h2>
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
          <p>No imported questions are student-ready yet. Review the blocked rows, then rerun the readiness audit.</p>
        )}
      </section>

      <section className="card">
        <p className="kicker">Samples</p>
        <h2>First indexed groups</h2>
        <div className="question-grid">
          {samples.map((item) => (
            <article className={`question-card ${item.skill}`} key={item.mediaId}>
              <span className="badge sapphire">{item.skill}</span>
              <h3>{item.cleanTitle}</h3>
              <p>{item.reason}</p>
              <p>{item.transcriptionCandidateReason}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="card">
        <p className="kicker">Commands</p>
        <h2>Run / resume</h2>
        <pre>{`npm.cmd run import:youtube-video-ielts:scan
npm.cmd run import:youtube-video-ielts -- --limit=10
npm.cmd run import:youtube-video-ielts -- --all --skill=reading
npm.cmd run import:youtube-video-ielts -- --all`}</pre>
      </section>
    </>
  );
}
