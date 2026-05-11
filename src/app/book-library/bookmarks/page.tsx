import { PageHero } from "@/components/PageHero";
import { getPublishedLessons } from "@/modules/books/bookLibraryDb";

export default async function BookmarksPage() {
  const lessons = await getPublishedLessons({ take: 2 });

  return (
    <>
      <PageHero
        kicker="Bookmarks"
        title="Saved IELTS lessons."
        description="Students can bookmark lessons with notes and return from the study plan or review center."
        aside={<p>Bookmarks require persisted student lesson bookmark records.</p>}
      />
      {lessons.length ? (
        <section className="grid grid-2">
          {lessons.map((lesson) => (
            <article className="card" key={lesson.id}>
              <h3>{lesson.title}</h3>
              <p>{lesson.lessonType}</p>
            </article>
          ))}
        </section>
      ) : (
        <section className="panel"><h2>No bookmarks yet</h2><p>Saved lessons will appear here after students bookmark published lessons.</p></section>
      )}
    </>
  );
}
