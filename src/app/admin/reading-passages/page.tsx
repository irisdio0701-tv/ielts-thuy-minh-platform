import { getReadingPassageAdminSummary } from "@/modules/reading/passageDb";

export default async function ReadingPassagesPage() {
  const { passages, report } = await getReadingPassageAdminSummary();
  const featured = passages[0] ?? null;

  return (
    <>
      <section className="page-hero">
        <p className="kicker">Reading Content</p>
        <h1>Reading Passage Editor and QA</h1>
        <p>Create original IELTS-style Academic and General Training passages, link evidence locations, and approve or reject versions.</p>
      </section>

      {featured ? (
        <section className="grid grid-2">
          <article className="panel">
            <p className="kicker">Latest persisted passage</p>
            <h2>{featured.title}</h2>
            <p>{featured.passageText.slice(0, 700)}{featured.passageText.length > 700 ? "..." : ""}</p>
          </article>
          <article className="panel">
            <h2>Quality Metrics</h2>
            <p>Module: {featured.module}</p>
            <p>Section: {featured.section}</p>
            <p>Word count: {featured.wordCount}</p>
            <p>Readability estimate: {featured.readabilityScore}</p>
            <p>Review status: {featured.reviewStatus}</p>
            <p>Linked questions: {featured.linkedQuestionCount}</p>
            <p>Evidence maps: {featured.evidenceCount}</p>
          </article>
        </section>
      ) : (
        <section className="panel">
          <h2>No persisted Reading passages yet</h2>
          <p>The editor is connected to the production Reading passage table. Import or create original IELTS-style passages to populate this page.</p>
        </section>
      )}

      <section className="panel">
        <h2>Reading QA Report</h2>
        <pre>{JSON.stringify(report, null, 2)}</pre>
      </section>
    </>
  );
}
