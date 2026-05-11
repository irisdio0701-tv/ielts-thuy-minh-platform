import { toFile } from "openai/uploads";
import { createOpenAIClient } from "../openaiClient";
import { validateOpenAIConfig } from "../validateOpenAIConfig";

export type TranscriptionInput = {
  userId?: string;
  audioBuffer: Buffer;
  filename?: string;
  mimeType?: string;
  model?: string;
};

export type TranscriptionResult = {
  transcript: string;
  model: string;
  raw: unknown;
};

export class OpenAITranscriptionProvider {
  async transcribeStudentAudio(input: TranscriptionInput): Promise<TranscriptionResult> {
    const config = validateOpenAIConfig("transcription");
    const client = createOpenAIClient("transcription") as any;
    const model = input.model || config.transcribeModel;
    const file = await toFile(input.audioBuffer, input.filename || "student-audio.webm", { type: input.mimeType || "audio/webm" });
    const response = await client.audio.transcriptions.create({ model, file });
    const transcript = (response as { text?: string }).text || "";
    if (!transcript.trim()) throw new Error("OpenAI transcription returned an empty transcript.");
    return { transcript, model, raw: response };
  }

  async transcribeWithTimestamps(input: TranscriptionInput): Promise<TranscriptionResult> {
    return this.transcribeStudentAudio(input);
  }
}
