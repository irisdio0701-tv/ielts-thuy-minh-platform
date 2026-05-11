import { OpenAIConfigurationError } from "./errors";
import { assertServerOnly } from "./guards/serverOnly";

export type OpenAIConfig = {
  apiKey: string;
  baseURL?: string;
  defaultModel: string;
  scoringModel: string;
  ttsModel: string;
  ttsVoice: string;
  transcribeModel: string;
  timeoutMs: number;
  maxRetries: number;
  mode: "production" | "development";
  featuresEnabled: boolean;
  teacherEnabled: boolean;
  scoringEnabled: boolean;
  ttsEnabled: boolean;
  transcriptionEnabled: boolean;
  maxInputChars: number;
  maxAudioMb: number;
};

function boolEnv(name: string, fallback: boolean) {
  const value = process.env[name];
  if (value === undefined || value === "") return fallback;
  return value.toLowerCase() === "true";
}

function numberEnv(name: string, fallback: number) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

export function getOpenAIConfig(): OpenAIConfig {
  assertServerOnly();
  return {
    apiKey: process.env.OPENAI_API_KEY || "",
    baseURL: process.env.OPENAI_BASE_URL || undefined,
    defaultModel: process.env.OPENAI_DEFAULT_MODEL || "gpt-5.5",
    scoringModel: process.env.OPENAI_SCORING_MODEL || "gpt-5.5",
    ttsModel: process.env.OPENAI_TTS_MODEL || "gpt-4o-mini-tts",
    ttsVoice: process.env.OPENAI_TTS_VOICE || "marin",
    transcribeModel: process.env.OPENAI_TRANSCRIBE_MODEL || "gpt-4o-transcribe",
    timeoutMs: numberEnv("OPENAI_TIMEOUT_MS", 60000),
    maxRetries: numberEnv("OPENAI_MAX_RETRIES", 2),
    mode: (process.env.OPENAI_MODE || "production") as "production" | "development",
    featuresEnabled: boolEnv("AI_FEATURES_ENABLED", true),
    teacherEnabled: boolEnv("AI_TEACHER_ENABLED", true),
    scoringEnabled: boolEnv("AI_SCORING_ENABLED", true),
    ttsEnabled: boolEnv("AI_TTS_ENABLED", true),
    transcriptionEnabled: boolEnv("AI_TRANSCRIPTION_ENABLED", true),
    maxInputChars: numberEnv("AI_MAX_INPUT_CHARS", 24000),
    maxAudioMb: numberEnv("AI_MAX_AUDIO_MB", 25),
  };
}

export function validateOpenAIConfig(feature: "teacher" | "scoring" | "tts" | "transcription" | "test" = "test") {
  const config = getOpenAIConfig();
  if (!config.featuresEnabled) throw new OpenAIConfigurationError("AI features are disabled by AI_FEATURES_ENABLED=false.");
  if (!config.apiKey) throw new OpenAIConfigurationError("OPENAI_API_KEY is missing. Add it to your production environment variables.");
  if (feature === "teacher" && !config.teacherEnabled) throw new OpenAIConfigurationError("AI Teacher is disabled by AI_TEACHER_ENABLED=false.");
  if (feature === "scoring" && !config.scoringEnabled) throw new OpenAIConfigurationError("AI scoring is disabled by AI_SCORING_ENABLED=false.");
  if (feature === "tts" && !config.ttsEnabled) throw new OpenAIConfigurationError("AI TTS is disabled by AI_TTS_ENABLED=false.");
  if (feature === "transcription" && !config.transcriptionEnabled) throw new OpenAIConfigurationError("AI transcription is disabled by AI_TRANSCRIPTION_ENABLED=false.");
  return config;
}
