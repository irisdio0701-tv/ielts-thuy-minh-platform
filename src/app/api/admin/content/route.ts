import { NextResponse } from "next/server";
import { ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = requireAnyRole(["teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const items = await prisma.contentItem.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      contentType: true,
      skill: true,
      title: true,
      topic: true,
      difficulty: true,
      questionType: true,
      publicationStatus: true,
      reviewStatus: true,
      sourceType: true,
      version: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return NextResponse.json(
    ok({
      source: "database_content_items",
      total: items.length,
      items,
      empty_state: items.length === 0 ? "No persisted content items are available yet." : "Persisted content items are available.",
    }),
  );
}
