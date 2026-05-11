import { NextResponse } from "next/server";
import { fail, ok } from "@/lib/apiResponse";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { getListeningAudioReadinessDashboard } from "@/modules/listening/listeningAudioQa";

export async function GET(request: Request) {
  const auth = requireAnyRole(["admin", "super_admin", "teacher"]);
  if (!auth.ok) return auth.response;
  const url = new URL(request.url);
  const limit = Number(url.searchParams.get("limit") || 50);
  const dashboard = await getListeningAudioReadinessDashboard({
    limit,
    page: Number(url.searchParams.get("page") || 1),
    audioStatus: url.searchParams.get("audioStatus") || undefined,
    learnerReady: url.searchParams.get("learnerReady") || undefined,
    search: url.searchParams.get("q") || undefined,
  });
  return NextResponse.json(ok(dashboard));
}
