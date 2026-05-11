import { PageHero } from "@/components/PageHero";
import { getPublishedBooks } from "@/modules/books/bookLibraryDb";

export default async function BookProgressPage() {
  const books = await getPublishedBooks();

  return (
    <>
      <PageHero
        kicker="Reading progress"
        title="Book, chapter, and lesson progress."
        description="Track started/completed lessons, reading percentage, quiz score, bookmarks, and linked practice completion."
        aside={<p>Progress updates feed study plan recommendations after persisted student activity exists.</p>}
      />
      {books.length ? (
        <section className="grid grid-2">
          {books.map((book) => (
            <article className="card" key={book.id}>
              <h3>{book.title}</h3>
              <p>Progress appears after the student starts this book.</p>
              <div className="progress-track"><div className="progress-fill" style={{ width: "0%" }} /></div>
            </article>
          ))}
        </section>
      ) : (
        <section className="panel"><h2>No book progress yet</h2><p>Progress will appear after published books and student reading activity are available.</p></section>
      )}
    </>
  );
}
