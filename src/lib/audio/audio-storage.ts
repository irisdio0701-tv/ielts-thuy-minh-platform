import fs from "fs";
import path from "path";

export type AudioStorageMetadata = {
  section: number;
  title: string;
  timestamp?: Date;
};

export type AudioStorageAdapter = {
  saveLocalAudio(sourcePath: string, metadata: AudioStorageMetadata): Promise<{ storagePath: string; publicUrl: string; fileName: string }>;
  getPublicUrl(storagePath: string): string;
  deleteAudio(storagePath: string): Promise<void>;
  exists(storagePath: string): boolean;
};

const DEFAULT_OUTPUT_DIR = "public/generated-audio/ielts-listening";

function outputDir() {
  return path.resolve(process.cwd(), process.env.IELTS_AUDIO_OUTPUT_DIR || DEFAULT_OUTPUT_DIR);
}

function publicPrefix() {
  const configured = process.env.IELTS_AUDIO_PUBLIC_PREFIX || "/generated-audio/ielts-listening";
  return configured.startsWith("/") ? configured : `/${configured}`;
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72) || "ielts-listening";
}

function stamp(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

export class LocalIeltsAudioStorageAdapter implements AudioStorageAdapter {
  async saveLocalAudio(sourcePath: string, metadata: AudioStorageMetadata) {
    fs.mkdirSync(outputDir(), { recursive: true });
    const timestamp = metadata.timestamp || new Date();
    const fileName = `ielts-listening-section-${metadata.section}-${slugify(metadata.title)}-${stamp(timestamp)}.mp3`;
    const storagePath = path.join(outputDir(), fileName);
    fs.copyFileSync(sourcePath, storagePath);
    return { storagePath, publicUrl: this.getPublicUrl(storagePath), fileName };
  }

  getPublicUrl(storagePath: string) {
    return `${publicPrefix()}/${path.basename(storagePath)}`;
  }

  async deleteAudio(storagePath: string) {
    if (fs.existsSync(storagePath)) fs.unlinkSync(storagePath);
  }

  exists(storagePath: string) {
    return fs.existsSync(storagePath);
  }
}
