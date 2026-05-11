import { PageHero } from "@/components/PageHero";
import { formatTargetBand, getPublishedBook } from "@/modules/books/bookLibraryDb";

export default async function EditBookPage({ params }: { params: { bookId: string } }) {
  const book = await getPublishedBook(params.bookId);

  if (!book) {
    return (
      <PageHero
        kicker="Edit book"
        title="Book not available"
        description="This persisted book record does not exist or is not published yet. Draft editing should be connected to the Book CMS API before use."
        aside={<p>Version history and audit logs must be written on every change.</p>}
      />
    );
  }

  return (
    <>
      <PageHero
        kicker="Edit book"
        title={book.title}
        description="Edit metadata, chapters, lessons, content blocks, version notes, and publish status."
        aside={<p>Version history and audit logs should be written on every change.</p>}
      />
      <section className="grid grid-2">
        <article className="card">
          <h2>Metadata</h2>
          <input defaultValue={book.title} />
          <input defaultValue={book.subtitle ?? ""} />
          <textarea defaultValue={formatTargetBand(book.targetBandMin, book.targetBandMax)} />
        </article>
        <article className="card">
          <h2>Actions</h2>
          <p>Book action endpoints must validate draft status, review status, and audit logging before publication changes.</p>
          <div className="btn-row">
            <button className="button">Validate</button>
            <button className="button secondary">Publish</button>
            <button className="button secondary">Unpublish</button>
            <button className="button secondary">Archive</button>
          </div>
        </article>
      </section>
    </>
  );
}
