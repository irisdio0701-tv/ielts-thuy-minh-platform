import { NextResponse } from "next/server";
import { ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const [books, recommendedLessons] = await Promise.all([
    prisma.book.findMany({ where: { publicationStatus: "published" }, orderBy: { publishedAt: "desc" }, take: 50 }),
    prisma.lesson.findMany({ where: { publicationStatus: "published" }, orderBy: { updatedAt: "desc" }, take: 10 }),
  ]);

  return NextResponse.json(
    ok({
      books,
      recommendedLessons,
      source: "database_book_library",
      empty_state: books.length === 0 ? "No published books are available yet." : "Published books are available.",
    }),
  );
}
