import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { ok, fail } from "@/lib/apiResponse";
import { prisma } from "@/lib/prisma";

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

export async function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const books = await prisma.book.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  return NextResponse.json(ok({ items: books, total: books.length, source: "database_books" }));
}

export async function POST(request: Request) {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const contentType = request.headers.get("content-type") || "";
  const body = (contentType.includes("application/json")
    ? await request.json().catch(() => ({}))
    : Object.fromEntries((await request.formData().catch(() => new FormData())).entries())) as Record<string, unknown>;
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const skillFocus = typeof body.skillFocus === "string" ? body.skillFocus.trim() : "";
  const level = typeof body.level === "string" ? body.level.trim() : "";
  if (!title || !skillFocus || !level) {
    return NextResponse.json(fail("BOOK_VALIDATION_FAILED", "title, skillFocus, and level are required."), { status: 400 });
  }

  const baseSlug = typeof body.slug === "string" && body.slug.trim() ? slugify(body.slug) : slugify(title);
  const book = await prisma.book.create({
    data: {
      id: randomUUID(),
      title,
      slug: `${baseSlug}-${Date.now()}`,
      subtitle: typeof body.subtitle === "string" ? body.subtitle.trim() : null,
      description: typeof body.description === "string" ? body.description.trim() : null,
      coverImageUrl: typeof body.coverImageUrl === "string" ? body.coverImageUrl.trim() : null,
      skillFocus,
      level,
      moduleType: typeof body.moduleType === "string" ? body.moduleType.trim() : "both",
      publicationStatus: "draft_for_human_review",
    },
  });

  return NextResponse.json(ok({ book, message: "Book draft created in the database and remains blocked until review." }), { status: 201 });
}
