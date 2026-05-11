import { PageHero } from "@/components/PageHero";
import { ChapterList } from "@/components/BookCards";
import { formatSkillFocus, formatTargetBand, getPublishedBook } from "@/modules/books/bookLibraryDb";

export default async function BookPage({ params }: { params: { bookId: string } }) {
  const book = await getPublishedBook(params.bookId);

  if (!book) {
    return (
      <>
        <PageHero
          kicker="Book"
          title="Book not available"
          description="This book is not published or does not exist in the persisted library yet."
          aside={<p>Student pages show published book records only.</p>}
        />
      </>
    );
  }

  return (
    <>
      <PageHero
        kicker="Book"
        title={book.title}
        description={book.subtitle ?? book.description ?? "Published IELTS study material."}
        aside={<p>{formatSkillFocus(book.skillFocus)} - {formatTargetBand(book.targetBandMin, book.targetBandMax)}</p>}
      />
      <ChapterList bookId={book.id} />
    </>
  );
}
