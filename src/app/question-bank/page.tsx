import Link from "next/link";
import {
  getQuestionBankPage,
  getQuestionBankSummary,
  getSkillLabel,
  questionSkills,
} from "@/modules/question-bank/ieltsQuestionBank";
import { uiText } from "@/modules/shared/uiText";

function buildHref(params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "" && value !== "all") {
      search.set(key, String(value));
    }
  });
  const query = search.toString();
  return query ? `/question-bank?${query}` : "/question-bank";
}

export default function QuestionBankPage({
  searchParams,
}: {
  searchParams?: { skill?: string; level?: string; q?: string; page?: string };
}) {
  const summary = getQuestionBankSummary();
  const result = getQuestionBankPage({
    skill: searchParams?.skill,
    level: searchParams?.level,
    query: searchParams?.q,
    page: Number(searchParams?.page ?? 1),
    pageSize: 24,
  });
  const scannedTotal = summary.readiness.totalScanned;
  const needsReview = summary.readiness.needsReview;
  const blocked = summary.readiness.blocked;

  return (
    <>
      <section className="question-bank-hero">
        <div>
          <p className="kicker">{uiText.questionBank.eyebrow}</p>
          <h1>{uiText.questionBank.title}</h1>
          <p className="question-bank-copy">
            {summary.totalQuestions.toLocaleString()} {uiText.questionBank.summary}
          </p>
          <p className="question-bank-copy">
            Audit truth: {scannedTotal.toLocaleString()} imported items scanned; {needsReview.toLocaleString()} need teacher/admin review; {blocked.toLocaleString()} are blocked or quarantined.
          </p>
          <div className="btn-row">
            {summary.totalQuestions > 0 ? (
              <Link className="button" href={result.questions[0] ? `/question-bank/practice/${encodeURIComponent(result.questions[0].id)}` : "/question-bank"}>
                {uiText.actions.startPractice}
              </Link>
            ) : (
              <Link className="button" href="/admin/content-review">
                Open Review Center
              </Link>
            )}
            <a className="button secondary" href="/question-bank/ielts-question-bank-summary.json">
              View Import Summary
            </a>
            <a className="button secondary" href="/question-bank/ielts-auto-audit-report.json">
              View Audit Report
            </a>
          </div>
        </div>
        <aside className="question-bank-stats-card">
          <span className="question-bank-illustration" aria-hidden="true" />
          <p className="kicker">{uiText.questionBank.autoAuditedBank}</p>
          <strong>{summary.totalQuestions.toLocaleString()}</strong>
          <span>{summary.topicCount} verified topics - {Object.keys(summary.byType).length} verified question types</span>
        </aside>
      </section>

      <section className="grid grid-4 question-bank-metrics" aria-label="Question bank totals">
        {questionSkills.map((skill) => (
          <Link
            className={`metric-card question-skill-card ${result.skill === skill ? "active" : ""}`}
            href={buildHref({ skill, level: result.level, q: result.query })}
            key={skill}
          >
            <p className="kicker">{getSkillLabel(skill)}</p>
            <span className="metric-value">{summary.bySkill[skill].toLocaleString()}</span>
            <p>{summary.readiness.bySkillScanned[skill].toLocaleString()} scanned; only strict IELTS-verified items are visible.</p>
          </Link>
        ))}
      </section>

      <section className="question-bank-panel">
        <div className="question-bank-panel-head">
          <div>
            <p className="kicker">{uiText.questionBank.practiceLibrary}</p>
            <h2>{result.total.toLocaleString()} {uiText.questionBank.questionsDisplayed}</h2>
          </div>
          <div className="badge-list">
            <Link className="badge amber" href={buildHref({ skill: "all", level: result.level, q: result.query })}>
              {uiText.questionBank.allSkills}
            </Link>
            {questionSkills.map((skill) => (
              <Link className="badge" href={buildHref({ skill, level: result.level, q: result.query })} key={skill}>
                {getSkillLabel(skill)}
              </Link>
            ))}
          </div>
        </div>

        <form className="question-bank-toolbar" action="/question-bank">
          <input name="q" defaultValue={result.query} placeholder={uiText.questionBank.searchPlaceholder} />
          <select name="skill" defaultValue={result.skill} aria-label="Skill filter">
            <option value="all">{uiText.questionBank.allSkills}</option>
            {questionSkills.map((skill) => (
              <option value={skill} key={skill}>{getSkillLabel(skill)}</option>
            ))}
          </select>
          <select name="level" defaultValue={result.level} aria-label="Level filter">
            <option value="all">{uiText.questionBank.allLevels}</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="very_high">Very High</option>
          </select>
          <button type="submit">{uiText.actions.filterQuestions}</button>
        </form>

        {result.questions.length === 0 ? (
          <div className="empty-state question-empty-state">
            <p className="kicker">Strict IELTS gate active</p>
            <h3>No student-facing questions pass verification yet.</h3>
            <p>
              The imported bank has been scanned, but student practice is intentionally empty until content has source evidence, answer/rubric logic, explanations, render validation, and teacher/admin approval.
            </p>
            <div className="btn-row">
              <Link className="button" href="/admin/content-review">Review blocked items</Link>
              <Link className="button secondary" href="/admin/content-audit">Open audit dashboard</Link>
            </div>
          </div>
        ) : (
          <div className="question-grid">
            {result.questions.map((item) => {
            return (
              <article className={`question-card ${item.skill}`} key={item.id}>
                <div className="question-card-header">
                  <span className="badge sapphire">{getSkillLabel(item.skill)}</span>
                  <span className="badge amber">{item.level}</span>
                  <span className="badge green">Ready for learners</span>
                </div>
                <h3>{item.typeLabel}</h3>
                <p className="question-topic">{item.topic} / {item.subtopic}</p>
                <p className="question-text">{item.question}</p>
                <p className="question-review-lock">
                  Answer key, explanation, transcript/model answer, and internal verification stay locked until you submit this practice item.
                </p>
                <Link className="button question-practice-button" href={`/question-bank/practice/${encodeURIComponent(item.id)}`}>
                  {uiText.questionBank.startQuestion}
                </Link>
              </article>
            );
            })}
          </div>
        )}

        {result.questions.length ? (
          <div className="question-pagination">
            <Link
              className="button secondary"
              href={buildHref({ skill: result.skill, level: result.level, q: result.query, page: Math.max(1, result.page - 1) })}
            >
              {uiText.actions.previousPage}
            </Link>
            <span>Page {result.page} / {result.totalPages}</span>
            <Link
              className="button secondary"
              href={buildHref({ skill: result.skill, level: result.level, q: result.query, page: Math.min(result.totalPages, result.page + 1) })}
            >
              {uiText.actions.nextPage}
            </Link>
          </div>
        ) : null}
      </section>
    </>
  );
}
