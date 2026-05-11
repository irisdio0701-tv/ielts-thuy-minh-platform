import { PageHero } from "@/components/PageHero";
import { getPublishedLessons } from "@/modules/books/bookLibraryDb";

export default async function BookReviewPage() {
  const lessons = await getPublishedLessons({ take: 100 });

  return (
    <>
      <PageHero
        kicker="Book review"
        title="Review lessons before publishing."
        description="Teachers/content reviewers can validate learning objectives, examples, weakness tags, linked practice, quizzes, and student-facing clarity."
        aside={<p>Student-facing content only appears after publication_status = published.</p>}
      />
      {lessons.length ? (
        <section className="grid grid-2">
          {lessons.map((lesson) => (
            <article className="card" key={lesson.id}>
              <p className="kicker">published</p>
              <h3>{lesson.title}</h3>
              <div className="btn-row"><button className="button">Approve</button><button className="button secondary">Needs revision</button></div>
            </article>
          ))}
        </section>
      ) : (
        <section className="panel"><h2>No lessons awaiting review</h2><p>Imported lesson drafts will appear here after they are persisted.</p></section>
      )}
    </>
  );
}
