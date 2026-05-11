import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getSpeakingSignedPlaybackForSubmission } from "@/modules/speaking/speakingAudioAssets";

export async function GET(
  _request: Request,
  { params }: { params: { submissionId: string } },
) {
  const auth = requireAnyRole(["student", "teacher", "admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const playback = await getSpeakingSignedPlaybackForSubmission({
    submissionId: params.submissionId,
    viewerUserId: auth.userId,
    viewerRole: auth.role,
    allowLegacyUrl: false,
  });

  if (!playback.ok) {
    return NextResponse.json(fail(playback.code, playback.message), { status: playback.status });
  }

  return NextResponse.json(
    ok({
      url: playback.url,
      expiresAt: playback.expiresAt,
      assetId: playback.asset?.id ?? null,
      mimeType: playback.asset?.mimeType ?? null,
      sizeBytes: playback.asset?.sizeBytes ?? null,
      transcriptStatus: playback.metadata?.transcriptStatus ?? "none",
      uploadStatus: playback.metadata?.uploadStatus ?? "uploaded",
    }),
  );
}
