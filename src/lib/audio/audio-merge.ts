import { spawn } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import ffmpegPath from "ffmpeg-static";

export type RenderedAudioSegment = {
  segmentIndex: number;
  speakerName: string;
  speakerRole: string;
  voiceKey: string;
  characterCount: number;
  filePath: string;
  pauseAfterMs: number;
  renderStatus: string;
};

function runFfmpeg(args: string[]) {
  return new Promise<void>((resolve, reject) => {
    if (!ffmpegPath) {
      reject(new Error("Audio merge dependency is unavailable. Install ffmpeg-static or configure FFmpeg path."));
      return;
    }
    const child = spawn(ffmpegPath, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    child.stderr.on("data", (chunk) => { stderr += String(chunk); });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(stderr || `ffmpeg exited with code ${code}`));
    });
  });
}

function concatFileLine(filePath: string) {
  return `file '${filePath.replace(/\\/g, "/").replace(/'/g, "'\\''")}'`;
}

async function createSilenceMp3(filePath: string, durationMs: number) {
  const seconds = Math.max(0.05, durationMs / 1000);
  await runFfmpeg([
    "-y",
    "-f", "lavfi",
    "-i", "anullsrc=r=24000:cl=mono",
    "-t", seconds.toFixed(3),
    "-q:a", "9",
    "-acodec", "libmp3lame",
    filePath,
  ]);
}

export async function mergeMp3Segments(input: {
  renderId: string;
  segments: RenderedAudioSegment[];
  outputPath: string;
  retainTempOnFailure?: boolean;
}) {
  if (!input.segments.length) throw new Error("No rendered audio segments are available to merge.");
  const mergeTempDir = fs.mkdtempSync(path.join(os.tmpdir(), `ielts-audio-merge-${input.renderId}-`));
  const concatPaths: string[] = [];
  const silencePaths: string[] = [];
  try {
    for (const segment of input.segments) {
      concatPaths.push(segment.filePath);
      if (segment.pauseAfterMs > 0) {
        const silencePath = path.join(mergeTempDir, `${String(segment.segmentIndex).padStart(4, "0")}-silence.mp3`);
        await createSilenceMp3(silencePath, segment.pauseAfterMs);
        silencePaths.push(silencePath);
        concatPaths.push(silencePath);
      }
    }
    const listPath = path.join(mergeTempDir, "concat-list.txt");
    fs.writeFileSync(listPath, concatPaths.map(concatFileLine).join("\n"), "utf8");
    fs.mkdirSync(path.dirname(input.outputPath), { recursive: true });
    await runFfmpeg([
      "-y",
      "-f", "concat",
      "-safe", "0",
      "-i", listPath,
      "-acodec", "libmp3lame",
      "-q:a", "2",
      input.outputPath,
    ]);
    fs.rmSync(mergeTempDir, { recursive: true, force: true });
    return { outputPath: input.outputPath, warning: null as string | null };
  } catch (error) {
    if (!input.retainTempOnFailure) fs.rmSync(mergeTempDir, { recursive: true, force: true });
    throw error;
  }
}
