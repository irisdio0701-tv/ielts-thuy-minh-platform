import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import { ScoreBandBadge } from "@/components/Badges";
import { SpeakingAudioRecorder } from "@/components/speaking/SpeakingAudioRecorder";
import { getQuestionBankPage, getQuestionBankSummary, getSkillLabel, type QuestionSkill } from "@/modules/question-bank/ieltsQuestionBank";
import { listContentForWorkflow } from "@/modules/review/contentDbWorkflow";
import type { Skill } from "@/modules/shared/types";
import { getReadingTestList } from "@/modules/reading/readingAttemptPack";

const skillCopy: Record<Skill, { title: string; description: string; testFlow: string }> = {
  reading: {
    title: "IELTS Academic Reading practice",
    description: "Passage-first practice with IELTS-style questions, timed answer entry, and review only after submission.",
    testFlow: "Passage panel, question panel, answer sheet, submit, score, explanation, and evidence review.",
  },
  listening: {
    title: "IELTS Academic Listening practice",
    description: "Audio-first practice with transcript and answer key hidden until submission. Audio quality remains under review where flagged.",
    testFlow: "Audio player, answer sheet, submit, score, and transcript review after submission.",
  },
  writing: {
    title: "IELTS Academic Writing practice",
    description: "Task 1 and Task 2 writing with editor, word count, honest AI/teacher-feedback states, and model answers locked before submit.",
    testFlow: "Prompt, timer guidance, answer editor, word count, submit, AI or teacher-feedback status.",
  },
  speaking: {
    title: "IELTS Speaking practice",
    description: "Part 1, Part 2, and Part 3 examiner-style practice with recorder support where the browser allows it.",
    testFlow: "Examiner prompt, cue-card style flow, recorder/manual transcript, submit, and feedback/pending-review state.",
  },
  vocab: {
    title: "Vocabulary games and SRS",
    description: "IELTS vocabulary practice connects Reading, Listening, Writing, and Speaking skill needs.",
    testFlow: "Vocabulary drills and review loops.",
  },
};

function isQuestionSkill(skill: Skill): skill is QuestionSkill {
  return ["reading", "listening", "writing", "speaking"].includes(skill);
}

export async function SkillPracticePage({ skill }: { skill: Skill }) {
  const dbContent = (await listContentForWorkflow({ publicationStatus: "published", take: 12 })).filter(
    (item) => item.skill === skill,
  );
  const summary = getQuestionBankSummary();
  const bankPage = isQuestionSkill(skill)
    ? getQuestionBankPage({ skill, page: 1, pageSize: 12 })
    : { questions: [], total: 0, totalPages: 0 };
  const copy = skillCopy[skill];
  const readyCount = isQuestionSkill(skill) ? summary.bySkill[skill] : dbContent.length;
  const scannedCount = isQuestionSkill(skill) ? summary.readiness.bySkillScanned[skill] : dbContent.length;
  const readingTests = skill === "reading" ? getReadingTestList(6) : [];

  return (
    <>
      <PageHero
        kicker={`${getSkillLabel(skill)} practice`}
        title={copy.title}
        description={copy.description}
        aside={
          <div>
            <ScoreBandBadge score="practice estimate" />
            <p>IELTS-style academic practice material. Not an official IELTS test.</p>
            <p>{readyCount.toLocaleString()} learner-ready items from {scannedCount.toLocaleString()} scanned/imported records.</p>
          </div>
        }
      >
        <div className="btn-row">
          <a className="button" href="#practice-list">Start practice</a>
          {readingTests[0] ? <Link className="button" href={`/practice/reading/${encodeURIComponent(readingTests[0].code)}/start`}>Start full Reading attempt</Link> : null}
          <a className="button secondary" href="/mock-test">Mock test readiness</a>
        </div>
      </PageHero>

      <section className="grid grid-2">
        <article className="panel">
          <h2>How this skill works</h2>
          <p>{copy.testFlow}</p>
          <p>Before submission, learner views do not show answer keys, transcripts, model answers, scoring rubrics, explanations, or internal verification metadata.</p>
        </article>
        <article className="panel">
          <h2>Status</h2>
          <p>{readyCount ? "Practice-safe items are available." : `No published ${skill} practice is available yet.`}</p>
          {skill === "listening" ? <p>Listening audio has a known QA flag: some audio should be re-rendered with a more natural TTS voice before final production promotion.</p> : null}
        </article>
      </section>

      {skill === "speaking" ? <SpeakingAudioRecorder /> : null}

      {skill === "reading" && readingTests.length ? (
        <section className="panel reading-test-picker" aria-label="Published Reading tests">
          <div className="section-heading">
            <div>
              <p className="kicker">Exam-style Reading attempts</p>
              <h2>Start a complete 40-question Reading test</h2>
            </div>
          </div>
          <div className="grid grid-3">
            {readingTests.map((test) => (
              <article className="metric-card" key={test.id}>
                <span>{test.code}</span>
                <h3>{test.title}</h3>
                <p>{test.passageCount} passages · {test.totalQuestions} questions</p>
                <Link className="button secondary" href={`/practice/reading/${encodeURIComponent(test.code)}/start`}>Start test</Link>
              </article>
            ))}
          </div>
        </section>
      ) : null}
      <section className="question-bank-panel" id="practice-list">
        <div className="question-bank-panel-head">
          <div>
            <p className="kicker">Learner-safe practice list</p>
            <h2>{readyCount.toLocaleString()} {getSkillLabel(skill)} items available</h2>
          </div>
          <Link className="button secondary" href={`/question-bank?skill=${skill}`}>Open full {getSkillLabel(skill)} bank</Link>
        </div>

        {bankPage.questions.length ? (
          <div className="question-grid">
            {bankPage.questions.map((item) => (
              <article className={`question-card ${item.skill}`} key={item.id}>
                <div className="question-card-header">
                  <span className="badge sapphire">{getSkillLabel(item.skill)}</span>
                  <span className="badge amber">{item.level}</span>
                  <span className="badge green">Ready for learners</span>
                </div>
                <h3>{item.typeLabel}</h3>
                <p className="question-topic">{item.topic} / {item.subtopic}</p>
                <p className="question-text">{item.question}</p>
                <p className="question-review-lock">Review material unlocks after submission only.</p>
                <Link className="button question-practice-button" href={`/question-bank/practice/${encodeURIComponent(item.id)}`}>
                  Start {getSkillLabel(item.skill)} Practice
                </Link>
              </article>
            ))}
          </div>
        ) : dbContent.length ? (
          <div className="badge-list">
            {dbContent.map((item) => <span className="badge green" key={item.id}>{item.title}</span>)}
          </div>
        ) : (
          <div className="empty-state question-empty-state">
            <p className="kicker">Strict learner gate active</p>
            <h3>No learner-safe {skill} items are available yet.</h3>
            <p>Admin/teacher users should review content, audio, answer logic, and publish readiness before this skill is shown to students.</p>
            <Link className="button secondary" href="/admin/content-review">Open content review</Link>
          </div>
        )}
      </section>
    </>
  );
}
