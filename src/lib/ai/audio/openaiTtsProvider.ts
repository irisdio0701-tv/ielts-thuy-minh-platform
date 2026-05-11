import { createHash } from "crypto";
import { createOpenAIClient } from "../openaiClient";
import { validateOpenAIConfig } from "../validateOpenAIConfig";

export type TTSRenderInput = {
  userId?: string;
  text: string;
  voice?: string;
  model?: string;
  format?: "mp3" | "wav" | "opus" | "aac" | "flac";
};

export type TTSRenderResult = {
  audioBuffer: Buffer;
  model: string;
  voice: string;
  mimeType: string;
  format: string;
  sizeBytes: number;
  checksum: string;
};

export class OpenAITtsProvider {
  async renderListeningAudio(input: TTSRenderInput): Promise<TTSRenderResult> {
    return this.renderMonologue(input);
  }

  async renderMonologue(input: TTSRenderInput): Promise<TTSRenderResult> {
    const config = validateOpenAIConfig("tts");
    const client = createOpenAIClient("tts") as any;
    const model = input.model || config.ttsModel;
    const voice = input.voice || config.ttsVoice;
    const format = input.format || "mp3";
    const response = await client.audio.speech.create({
      model,
      voice,
      input: input.text,
      response_format: format,
    });
    const arrayBuffer = await response.arrayBuffer();
    const audioBuffer = Buffer.from(arrayBuffer);
    if (audioBuffer.length === 0) throw new Error("OpenAI TTS returned an empty audio file.");
    return {
      audioBuffer,
      model,
      voice,
      mimeType: format === "mp3" ? "audio/mpeg" : `audio/${format}`,
      format,
      sizeBytes: audioBuffer.length,
      checksum: createHash("sha256").update(audioBuffer).digest("hex"),
    };
  }

  async renderDialogue(input: TTSRenderInput): Promise<TTSRenderResult> {
    return this.renderMonologue(input);
  }
}
