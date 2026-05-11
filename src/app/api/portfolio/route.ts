import { NextResponse } from "next/server";
import { ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getEvidenceCenterView } from "@/modules/evidence/evidenceDb";

export async function GET() {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;
  const view = await getEvidenceCenterView();
  return NextResponse.json(ok({
    source: "production_database",
    artifacts: view.artifacts,
    certificates: view.certificates,
    feedback: view.feedback,
    recentWriting: view.writingSubmissions,
    recentSpeaking: view.speakingSubmissions,
    total: view.artifacts.length + view.certificates.length + view.feedback.length,
    message: view.userId ? "Portfolio evidence loaded from student-owned records." : "Authentication is required to load portfolio evidence.",
  }));
}
