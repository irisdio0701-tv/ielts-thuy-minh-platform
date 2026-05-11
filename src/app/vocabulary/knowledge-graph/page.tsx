import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import { getVocabularyAcademyData } from "@/modules/vocab/vocabDb";

export default async function VocabGraphPage() {
  const data = await getVocabularyAcademyData();
  const { metrics } = data;
  const clusters = data.recentWords.reduce<Record<string, number>>((acc, word) => {
    const topic = word.topic ?? "General";
    acc[topic] = (acc[topic] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <>
      <PageHero
        kicker="Vocabulary Knowledge Graph"
        title="Topic Clusters, Collocations, and Active Recall Evidence."
        description="The graph view uses persisted vocabulary topics and SRS records. It does not expose unreviewed generated vocabulary as production content."
        aside={
          <div className="badge-list">
            <span className="badge green">Topic clusters</span>
            <span className="badge amber">Reviewed words only</span>
            <span className="badge blue">SRS evidence</span>
          </div>
        }
      />

      <section className="grid grid-4">
        <article className="metric-card"><span>Persisted Words</span><strong>{metrics.persistedWords.toLocaleString()}</strong><p>Vocabulary entries in the database.</p></article>
        <article className="metric-card"><span>Published Words</span><strong>{metrics.publishedWords.toLocaleString()}</strong><p>Approved or published vocabulary.</p></article>
        <article className="metric-card"><span>Due Reviews</span><strong>{metrics.dueReviews.toLocaleString()}</strong><p>SRS records due now.</p></article>
        <article className="metric-card"><span>Clusters</span><strong>{Object.keys(clusters).length.toLocaleString()}</strong><p>Topics represented in latest records.</p></article>
      </section>

      <section className="grid grid-2">
        <article className="panel">
          <h2>Latest Topic Clusters</h2>
          {Object.keys(clusters).length === 0 ? <p>No vocabulary clusters are available yet.</p> : (
            <div className="stack-list">
              {Object.entries(clusters).map(([topic, count]) => (
                <div className="soft-card" key={topic}>
                  <p className="kicker">{topic}</p>
                  <h3>{count} recent words</h3>
                </div>
              ))}
            </div>
          )}
        </article>
        <article className="panel">
          <h2>Graph Governance</h2>
          <p>
            Word-family maps, collocation edges, synonym precision, and misuse detection should be generated from reviewed vocabulary records and learner errors, not from unverified bulk text.
          </p>
          <div className="button-row">
            <Link className="button" href="/vocabulary">Vocabulary Academy</Link>
            <Link className="button secondary" href="/analytics/vocabulary">Vocabulary Analytics</Link>
          </div>
        </article>
      </section>
    </>
  );
}
