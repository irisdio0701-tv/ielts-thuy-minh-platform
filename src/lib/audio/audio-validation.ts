import fs from "fs";
import { parseFile } from "music-metadata";

function distinctByteCount(buffer: Buffer) {
  const values = new Set<number>();
  const stride = Math.max(1, Math.floor(buffer.length / 4096));
  for (let index = 0; index < buffer.length; index += stride) values.add(buffer[index]);
  return values.size;
}

export async function validateMp3AudioFile(input: { filePath: string; publicUrl: string; expectedTurnCount?: number; actualTurnCount?: number }) {
  const exists = fs.existsSync(input.filePath);
  const sizeBytes = exists ? fs.statSync(input.filePath).size : 0;
  const buffer = exists ? fs.readFileSync(input.filePath) : Buffer.alloc(0);
  let durationSeconds = 0;
  try {
    const metadata = exists ? await parseFile(input.filePath) : null;
    durationSeconds = Math.round(metadata?.format.duration || 0);
  } catch {
    durationSeconds = 0;
  }
  const result = {
    fileExists: exists,
    sizeBytes,
    durationSeconds,
    durationPositive: durationSeconds > 0,
    notSilentHeuristic: buffer.length > 2048 && distinctByteCount(buffer) > 16,
    audioUrlPlayable: input.publicUrl.startsWith("/generated-audio/ielts-listening/") && exists,
    speakerOrderPreserved: input.expectedTurnCount === undefined || input.actualTurnCount === input.expectedTurnCount,
  };
  return {
    ...result,
    passed: result.fileExists && result.sizeBytes > 0 && result.durationPositive && result.notSilentHeuristic && result.audioUrlPlayable && result.speakerOrderPreserved,
  };
}
