import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import { formatSkillFocus, formatTargetBand, getPublishedBooks } from "@/modules/books/bookLibraryDb";

export default async function AdminBooksPage() {
  const books = await getPublishedBooks(100);

  return (
    <>
      <PageHero
        kicker="Admin Book CMS"
        title="Create, edit, validate, and publish IELTS learning content."
        description="Admin can create books, chapters, lessons, content blocks, links to weaknesses/practice, version history, and publish gates."
        aside={<p>Do not auto-publish. New content starts draft_for_human_review.</p>}
      />
      <div className="card">
        <div className="btn-row" style={{ marginTop: 0, marginBottom: 18 }}>
          <Link className="button" href="/admin/books/new">Create book</Link>
          <Link className="button secondary" href="/admin/content-links">Manage content links</Link>
        </div>
        {books.length ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Book</th><th>Skill</th><th>Band</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {books.map((book) => (
                  <tr key={book.id}>
                    <td><strong>{book.title}</strong><br />{book.subtitle ?? book.description}</td>
                    <td>{formatSkillFocus(book.skillFocus)}</td>
                    <td>{formatTargetBand(book.targetBandMin, book.targetBandMax)}</td>
                    <td><span className="badge green">published</span></td>
                    <td><Link href={`/admin/books/${book.id}/edit`}>Edit</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <section className="panel"><h2>No persisted books yet</h2><p>Create or import book content, then review and publish it before students can see it.</p></section>
        )}
      </div>
    </>
  );
}
