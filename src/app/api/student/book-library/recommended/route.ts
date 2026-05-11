import { NextResponse } from "next/server";
import { ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const recommendedLessons = await prisma.lesson.findMany({ where: { publicationStatus: "published" }, orderBy: { updatedAt: "desc" }, take: 10 });
  return NextResponse.json(ok({ items: recommendedLessons, total: recommendedLessons.length, source: "database_recommended_lessons", empty_state: recommendedLessons.length === 0 ? "No recommended lessons are available yet." : "Recommended lessons are available." }));
}
