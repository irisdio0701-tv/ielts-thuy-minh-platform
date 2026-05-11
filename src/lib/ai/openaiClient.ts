import OpenAI from "openai";
import { assertServerOnly } from "./guards/serverOnly";
import { validateOpenAIConfig } from "./validateOpenAIConfig";

export function createOpenAIClient(feature: "teacher" | "scoring" | "tts" | "transcription" | "test" = "test") {
  assertServerOnly();
  const config = validateOpenAIConfig(feature);
  return new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseURL,
    timeout: config.timeoutMs,
    maxRetries: config.maxRetries,
  });
}
