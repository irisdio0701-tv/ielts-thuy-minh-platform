import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import { getVocabularyAcademyData } from "@/modules/vocab/vocabDb";

export default async function VocabularyPage() {
  const data = await getVocabularyAcademyData();
  const { metrics } = data;

  return (
    <>
      <PageHero
        kicker="Vocabulary Academy"
        title="Vocabulary, Collocation, and SRS Practice."
        description="Vocabulary practice is connected to persisted word records, spaced repetition reviews, game sessions, and teacher-reviewed publication status."
        aside={
          <div className="badge-list">
            <span className="badge green">SRS ready</span>
            <span className="badge amber">Review before publish</span>
            <span className="badge blue">IELTS lexical resource</span>
          </div>
        }
      />

      {data.emptyState ? (
        <section className="panel">
          <h2>No production vocabulary entries yet</h2>
          <p>{data.emptyState}</p>
          <Link className="button secondary" href="/admin/import/vocab">Import vocabulary</Link>
        </section>
      ) : null}

      <section className="grid grid-4">
        <article className="metric-card">
          <span>Persisted Words</span>
          <strong>{metrics.persistedWords.toLocaleString()}</strong>
          <p>{metrics.publishedWords.toLocaleString()} approved or published.</p>
        </article>
        <article className="metric-card">
          <span>Review Queue</span>
          <strong>{metrics.draftWords.toLocaleString()}</strong>
          <p>Vocabulary records awaiting review.</p>
        </article>
        <article className="metric-card">
          <span>SRS Due</span>
          <strong>{metrics.dueReviews.toLocaleString()}</strong>
          <p>{metrics.masteredReviews.toLocaleString()} mastered review records.</p>
        </article>
        <article className="metric-card">
          <span>Game Sessions</span>
          <strong>{metrics.gameSessions.toLocaleString()}</strong>
          <p>{metrics.gameTemplates.toLocaleString()} IELTS vocabulary game templates.</p>
        </article>
      </section>

      <section className="grid grid-2">
        {data.games.map((game) => (
          <article className="card" key={game.gameId}>
            <p className="kicker">{game.coreSkill}</p>
            <h3>{game.name}</h3>
            <p>{game.goal}</p>
            <p><strong>IELTS use:</strong> {game.ieltsUse}</p>
          </article>
        ))}
      </section>

      <section className="panel">
        <div className="section-heading">
          <div>
            <p className="kicker">Vocabulary records</p>
            <h2>Latest persisted words</h2>
          </div>
          <Link className="button secondary" href="/analytics/vocabulary">Open vocabulary analytics</Link>
        </div>
        {data.recentWords.length === 0 ? (
          <p>No vocabulary records to display yet.</p>
        ) : (
          <div className="responsive-table">
            <table>
              <thead>
                <tr>
                  <th>Term</th>
                  <th>Part of Speech</th>
                  <th>Topic</th>
                  <th>Band Range</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.recentWords.map((word) => (
                  <tr key={word.id}>
                    <td><strong>{word.term}</strong></td>
                    <td>{word.partOfSpeech}</td>
                    <td>{word.topic ?? "General"}</td>
                    <td>{word.ieltsBandRange ?? "Not set"}</td>
                    <td><span className={word.publicationStatus === "approved" || word.publicationStatus === "published" ? "badge green" : "badge amber"}>{word.publicationStatus}</span></td>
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
