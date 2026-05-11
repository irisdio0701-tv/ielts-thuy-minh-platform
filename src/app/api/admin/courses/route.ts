import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { prisma } from "@/lib/prisma";
import { getAdminCourses } from "@/modules/courses/courseDb";

async function readBody(request: Request) {
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("application/json")) return request.json().catch(() => ({}));
  return Object.fromEntries((await request.formData().catch(() => new FormData())).entries());
}

export async function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const courses = await getAdminCourses();
  return NextResponse.json(ok({ items: courses, total: courses.length, source: "production_course_store" }));
}

export async function POST(request: Request) {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const body = (await readBody(request)) as Record<string, unknown>;
  const title = String(body.title || "").trim();
  const ieltsModule = String(body.module || "").trim();
  const targetBandRaw = String(body.targetBand || "").trim();
  const targetBand = targetBandRaw ? Number(targetBandRaw) : null;
  const teacherId = String(body.teacherId || "").trim() || null;
  const note = String(body.note || "").trim();

  if (!title || !ieltsModule) {
    return NextResponse.json(fail("COURSE_VALIDATION_FAILED", "Course title and IELTS module are required."), {
      status: 400,
    });
  }

  if (targetBand !== null && (!Number.isFinite(targetBand) || targetBand < 0 || targetBand > 9)) {
    return NextResponse.json(fail("COURSE_TARGET_BAND_INVALID", "Target band must be a number between 0 and 9."), {
      status: 400,
    });
  }

  const course = await prisma.prodCourse.create({
    data: {
      title,
      module: ieltsModule,
      targetBand,
      teacherId,
      status: "draft",
      metadataJson: JSON.stringify({
        note,
        createdFrom: "admin_course_form",
        createdBy: auth.userId,
      }),
    },
  });

  return NextResponse.json(ok({ course, message: "Course draft created and blocked from publishing until reviewed." }), {
    status: 201,
  });
}
