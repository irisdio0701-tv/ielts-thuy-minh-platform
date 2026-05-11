import { PageHero } from "@/components/PageHero";
import { LessonList } from "@/components/BookCards";
import { getBookChapter, getPublishedLessons } from "@/modules/books/bookLibraryDb";

export default async function ChapterPage({ params }: { params: { chapterId: string } }) {
  const chapter = await getBookChapter(params.chapterId);
  const lessons = await getPublishedLessons({ chapterId: params.chapterId, take: 24 });

  if (!chapter) {
    return (
      <PageHero
        kicker="Chapter"
        title="Chapter not available"
        description="This chapter is not published or does not exist in the persisted library yet."
        aside={<p>Published chapters are visible after review.</p>}
      />
    );
  }

  return (
    <>
      <PageHero
        kicker="Chapter"
        title={chapter.title}
        description="Read objectives, open lessons, and connect learning to practice."
        aside={<p>{chapter.estimatedReadingTime} minutes. Progress and linked practice attach here.</p>}
      />
      <section className="card" style={{ marginBottom: 18 }}>
        <h2>Chapter overview</h2>
        <p>{chapter.content}</p>
      </section>
      <LessonList lessonIds={lessons.map((lesson) => lesson.id)} />
    </>
  );
}
