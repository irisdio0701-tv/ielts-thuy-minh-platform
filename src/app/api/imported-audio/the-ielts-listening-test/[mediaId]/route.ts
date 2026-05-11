import fs from "node:fs";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { getTheIeltsListeningTestMediaById } from "@/modules/listening/theIeltsListeningTestImportSystem";

const mimeByExtension: Record<string, string> = {
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".mp4": "audio/mp4",
  ".wav": "audio/wav",
  ".webm": "audio/webm",
  ".ogg": "audio/ogg",
  ".flac": "audio/flac",
  ".aac": "audio/aac",
};

export async function GET(request: Request, { params }: { params: { mediaId: string } }) {
  const item = getTheIeltsListeningTestMediaById(params.mediaId);
  if (!item || item.skill !== "listening") {
    return NextResponse.json({ error: "Imported listening audio was not found or is not publishable." }, { status: 404 });
  }

  const stat = fs.statSync(item.sourcePath);
  const mimeType = mimeByExtension[item.extension] || "application/octet-stream";
  const range = request.headers.get("range");
  if (range) {
    const match = range.match(/bytes=(\d+)-(\d*)/);
    if (match) {
      const start = Number(match[1]);
      const end = match[2] ? Number(match[2]) : stat.size - 1;
      if (Number.isFinite(start) && Number.isFinite(end) && start <= end && start < stat.size) {
        const safeEnd = Math.min(end, stat.size - 1);
        const stream = fs.createReadStream(item.sourcePath, { start, end: safeEnd });
        return new Response(Readable.toWeb(stream) as ReadableStream, {
          status: 206,
          headers: {
            "Content-Type": mimeType,
            "Content-Length": String(safeEnd - start + 1),
            "Content-Range": `bytes ${start}-${safeEnd}/${stat.size}`,
            "Accept-Ranges": "bytes",
            "Cache-Control": "private, max-age=3600",
            "X-IELTS-TRANG-ANH-Media-Id": item.mediaId,
          },
        });
      }
    }
  }

  const stream = fs.createReadStream(item.sourcePath);
  return new Response(Readable.toWeb(stream) as ReadableStream, {
    headers: {
      "Content-Type": mimeType,
      "Content-Length": String(stat.size),
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, max-age=3600",
      "X-IELTS-TRANG-ANH-Media-Id": item.mediaId,
    },
  });
}
