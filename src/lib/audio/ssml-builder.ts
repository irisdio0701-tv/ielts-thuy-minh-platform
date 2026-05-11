import { assertNoRawStandaloneIeltsInTtsPayload, normalizeForTTS } from "./pronunciation-normalizer";

export const IELTS_PAUSE_MS = {
  shortDialogue: 250,
  normalInstruction: 700,
  sectionTransition: 900,
  questionPreview: 1200,
  longAcademicLecture: 1500,
} as const;

export type SsmlBuildOptions = {
  introPauseMs?: number;
  sentencePauseMs?: number;
  pauseAfterMs?: number;
  speakingRate?: number;
  pitch?: number;
};

export function escapeXmlText(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function clampPause(value: number | undefined, fallback: number) {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(5000, Math.round(value)));
}

function clampRate(value: number | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0.94;
  return Math.max(0.65, Math.min(1.25, value));
}

function clampPitch(value: number | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.max(-10, Math.min(10, value));
}

function withSentenceBreaks(escapedText: string, pauseMs: number) {
  return escapedText
    .replace(/([.!?])\s+/g, `$1 <break time="${pauseMs}ms"/> `)
    .replace(/;\s+/g, `; <break time="${Math.min(pauseMs, 500)}ms"/> `);
}

export function buildSSMLFromText(text: string, options: SsmlBuildOptions = {}) {
  const normalized = normalizeForTTS(text);
  const escaped = escapeXmlText(normalized);
  const sentencePauseMs = clampPause(options.sentencePauseMs, IELTS_PAUSE_MS.normalInstruction);
  const introPauseMs = clampPause(options.introPauseMs, 0);
  const pauseAfterMs = clampPause(options.pauseAfterMs, 0);
  const speakingRate = Math.round(clampRate(options.speakingRate) * 100);
  const pitch = clampPitch(options.pitch);
  const pitchValue = pitch > 0 ? `+${pitch.toFixed(1)}st` : `${pitch.toFixed(1)}st`;
  const ssml = [
    "<speak>",
    introPauseMs ? `<break time="${introPauseMs}ms"/>` : "",
    `<prosody rate="${speakingRate}%" pitch="${pitchValue}">`,
    withSentenceBreaks(escaped, sentencePauseMs),
    "</prosody>",
    pauseAfterMs ? `<break time="${pauseAfterMs}ms"/>` : "",
    "</speak>",
  ].filter(Boolean).join("");
  assertNoRawStandaloneIeltsInTtsPayload(ssml);
  return ssml;
}

export function buildSSMLFromSpeakerTurn(turn: { text: string; pauseAfterMs?: number }, options: SsmlBuildOptions = {}) {
  return buildSSMLFromText(turn.text, {
    ...options,
    pauseAfterMs: turn.pauseAfterMs ?? options.pauseAfterMs ?? IELTS_PAUSE_MS.shortDialogue,
  });
}
