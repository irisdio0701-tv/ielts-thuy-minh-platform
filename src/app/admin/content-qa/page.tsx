import Link from "next/link";
import { ContentQaDimensionsPanel, ContentQaPanel, ContentReportsTable } from "@/components/OpsCards";
import { PageHero } from "@/components/PageHero";
import { getIeltsSuitabilitySummary } from "@/modules/question-bank/ieltsSuitabilitySystem";
import { getAcademicIeltsFilterSummary } from "@/modules/question-bank/academicIeltsFilterSystem";

export default function ContentQaPage() {
  const suitability = getIeltsSuitabilitySummary();
  const academicFilter = getAcademicIeltsFilterSummary();
  return (
    <>
      <PageHero
        kicker="Stage 14 content QA"
        title="Editorial review, compliance, answer keys, and reports."
        description="Content QA prevents broken questions, unclear explanations, unsafe wording, duplicate content, and unreviewed drafts from reaching students."
        aside={<p>Publish approval requires content QA and compliance checks.</p>}
      />
      <section className="grid grid-4">
        <article className="metric-card">
          <p className="kicker">IELTS-suitable for review</p>
          <span className="metric-value">{suitability.keptForIeltsReview.toLocaleString()}</span>
        </article>
        <article className="metric-card">
          <p className="kicker">Needs human review</p>
          <span className="metric-value">{suitability.needsHumanReview.toLocaleString()}</span>
        </article>
        <article className="metric-card">
          <p className="kicker">Quarantined non-IELTS</p>
          <span className="metric-value">{suitability.quarantinedNonIelts.toLocaleString()}</span>
        </article>
        <article className="metric-card">
          <p className="kicker">Audio deleted</p>
          <span className="metric-value">{suitability.audioDeleted}</span>
        </article>
      </section>
      <section className="panel">
        <h2>IELTS suitability gate</h2>
        <p>{suitability.policy}</p>
        <p className="small-text">
          Last checked: {suitability.generatedAt || "Not yet run"} | AI sample reviews completed: {suitability.aiSampleCompleted}
        </p>
      </section>
      <section className="grid grid-3">
        <article className="metric-card">
          <p className="kicker">Academic IELTS core</p>
          <span className="metric-value">{academicFilter.academicCore.toLocaleString()}</span>
        </article>
        <article className="metric-card">
          <p className="kicker">Academic review queue</p>
          <span className="metric-value">{academicFilter.academicReview.toLocaleString()}</span>
        </article>
        <article className="metric-card">
          <p className="kicker">Archived non-academic</p>
          <span className="metric-value">{academicFilter.archivedNotAcademic.toLocaleString()}</span>
        </article>
      </section>
      <section className="panel">
        <h2>Academic IELTS-only filter</h2>
        <p>{academicFilter.policy}</p>
        <p className="small-text">Last checked: {academicFilter.generatedAt || "Not yet run"} | Audio deleted: {academicFilter.audioDeleted}</p>
      </section>
      <section className="grid grid-3">
        <Link className="metric-card" href="/admin/content-qa/verification-workflow">
          <span>Verification Workflow</span>
          <strong>Open</strong>
          <p>Review blocked/student-ready lifecycle status, blocking reasons, and mock-test eligibility.</p>
        </Link>
        <Link className="metric-card" href="/admin/content-qa/answer-key-audit">
          <span>Answer Key Audit</span>
          <strong>Open</strong>
          <p>Review key coverage, verification status, and blocked answer-key samples.</p>
        </Link>
        <Link className="metric-card" href="/admin/content-qa/question-completeness">
          <span>Question Completeness</span>
          <strong>Open</strong>
          <p>Check whether questions have enough evidence, assets, rubrics, and explanations.</p>
        </Link>
        <Link className="metric-card" href="/admin/content-qa/question-publish-batches">
          <span>10k Publish Batches</span>
          <strong>Open</strong>
          <p>Plan controlled 10,000-question releases after QA gates pass.</p>
        </Link>
      </section>
      <ContentQaPanel />
      <section className="card"><h2>QA dimensions</h2><ContentQaDimensionsPanel /></section>
      <section className="card"><h2>Content reports</h2><ContentReportsTable /></section>
    </>
  );
}
