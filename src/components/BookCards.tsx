import Link from "next/link";
import {
  formatSkillFocus,
  formatTargetBand,
  getPublishedBooks,
  getPublishedLessons,
  getWeaknessTags,
} from "@/modules/books/bookLibraryDb";

export async function BookCards() {
  const books = await getPublishedBooks();

  if (!books.length) {
    return (
      <section className="panel">
        <h2>No published books yet</h2>
        <p>Books will appear here after an administrator publishes reviewed book content.</p>
      </section>
    );
  }

  return (
    <section className="grid grid-2">
      {books.map((book) => (
        <article className="card" key={book.id}>
          <p className="kicker">{formatSkillFocus(book.skillFocus)} - {formatTargetBand(book.targetBandMin, book.targetBandMax)}</p>
          <h3>{book.title}</h3>
          <p>{book.subtitle ?? book.description ?? "Published IELTS study material."}</p>
          <p>Progress appears after the student starts this book.</p>
          <div className="btn-row"><Link className="button" href={`/book-library/books/${book.id}`}>Open book</Link></div>
        </article>
      ))}
    </section>
  );
}

export async function RecommendedLessonCards() {
  const lessons = await getPublishedLessons({ take: 6 });

  if (!lessons.length) {
    return (
      <section className="panel">
        <h2>No recommendations yet</h2>
        <p>Recommendations will appear after published lessons and student weakness data are available.</p>
      </section>
    );
  }

  return (
    <section className="grid grid-2">
      {lessons.map((lesson) => {
        const tags = getWeaknessTags(lesson.weaknessTagsJson);
        return (
          <article className="card" key={lesson.id}>
            <p className="kicker">{lesson.estimatedMinutes} minutes - {lesson.difficultyLevel}</p>
            <h3>{lesson.title}</h3>
            <p>{lesson.lessonType}</p>
            <div className="badge-list">{tags.map((tag) => <span className="badge amber" key={tag}>{tag}</span>)}</div>
            <div className="btn-row"><Link className="button secondary" href={`/book-library/lessons/${lesson.id}`}>Start lesson</Link></div>
          </article>
        );
      })}
    </section>
  );
}

export async function ChapterList({ bookId }: { bookId: string }) {
  const lessons = await getPublishedLessons({ bookId, take: 24 });

  if (!lessons.length) {
    return (
      <section className="panel">
        <h2>No published lessons in this book yet</h2>
        <p>Lessons will appear after the book content is reviewed and published.</p>
      </section>
    );
  }

  return <LessonList lessonIds={lessons.map((lesson) => lesson.id)} />;
}

export async function LessonList({ lessonIds }: { lessonIds: string[] }) {
  const lessons = (await getPublishedLessons({ take: 100 })).filter((lesson) => lessonIds.includes(lesson.id));

  if (!lessons.length) {
    return (
      <section className="panel">
        <h2>No published lessons yet</h2>
        <p>This section is waiting for reviewed lesson records.</p>
      </section>
    );
  }

  return (
    <section className="grid grid-2">
      {lessons.map((lesson) => (
        <article className="card" key={lesson.id}>
          <p className="kicker">{lesson.lessonType}</p>
          <h3>{lesson.title}</h3>
          <p>{lesson.estimatedMinutes} minutes - {lesson.difficultyLevel}</p>
          <Link className="button secondary" href={`/book-library/lessons/${lesson.id}`}>Read lesson</Link>
        </article>
      ))}
    </section>
  );
}
