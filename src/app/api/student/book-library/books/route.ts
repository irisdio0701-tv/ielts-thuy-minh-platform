import { NextResponse } from "next/server";
import { ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const books = await prisma.book.findMany({ where: { publicationStatus: "published" }, orderBy: { publishedAt: "desc" }, take: 50 });
  return NextResponse.json(ok({ items: books, total: books.length, source: "database_published_books", empty_state: books.length === 0 ? "No published books are available yet." : "Published books are available." }));
}
