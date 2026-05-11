import { PageHero } from "@/components/PageHero";
import { getPublishedLessons, getWeaknessTags } from "@/modules/books/bookLibraryDb";

export default async function ContentLinksPage() {
  const lessons = await getPublishedLessons({ take: 100 });

  return (
    <>
      <PageHero
        kicker="Content links"
        title="Connect lessons to weaknesses and practice."
        description="Lessons can link to weakness tags, question types, practice sets, target bands, study plan tasks, and review center patterns."
        aside={<p>These links power recommended lessons and next practice.</p>}
      />
      {lessons.length ? (
        <section className="grid grid-2">
          {lessons.map((lesson) => (
            <article className="card" key={lesson.id}>
              <h3>{lesson.title}</h3>
              <div className="badge-list">
                {getWeaknessTags(lesson.weaknessTagsJson).map((tag) => <span className="badge amber" key={tag}>{tag}</span>)}
              </div>
              <p>Practice link target: {lesson.skillFocus} - adaptive difficulty</p>
            </article>
          ))}
        </section>
      ) : (
        <section className="panel"><h2>No lesson links yet</h2><p>Links will appear after lessons are persisted with weakness tags and practice targets.</p></section>
      )}
    </>
  );
}
