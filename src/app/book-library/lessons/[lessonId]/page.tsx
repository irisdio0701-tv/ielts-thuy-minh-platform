import { PageHero } from "@/components/PageHero";
import { getPublishedLesson, getWeaknessTags } from "@/modules/books/bookLibraryDb";

export default async function LessonPage({ params }: { params: { lessonId: string } }) {
  const lesson = await getPublishedLesson(params.lessonId);

  if (!lesson) {
    return (
      <PageHero
        kicker="Lesson"
        title="Lesson not available"
        description="This lesson is not published or does not exist in the persisted library yet."
        aside={<p>Student lesson pages show published lessons only.</p>}
      />
    );
  }

  const tags = getWeaknessTags(lesson.weaknessTagsJson);

  return (
    <>
      <PageHero
        kicker="Lesson"
        title={lesson.title}
        description={`${lesson.lessonType} - ${lesson.estimatedMinutes} minutes - ${lesson.difficultyLevel}`}
        aside={<p>Linked to: {tags.length ? tags.join(", ") : "general IELTS improvement"}</p>}
      />
      <section className="grid grid-2">
        {lesson.blocks.length ? lesson.blocks.map((block) => (
          <article className="card" key={block.id}>
            <p className="kicker">{block.blockType}</p>
            <pre>{JSON.stringify(block.content, null, 2)}</pre>
          </article>
        )) : (
          <article className="card">
            <h2>No lesson blocks yet</h2>
            <p>This lesson is published, but detailed content blocks have not been attached.</p>
          </article>
        )}
      </section>
      <div className="btn-row">
        <button className="button">Bookmark lesson</button>
        <button className="button secondary">Mark complete</button>
        <a className="button secondary" href="/practice-queue">Go to linked practice</a>
      </div>
    </>
  );
}
