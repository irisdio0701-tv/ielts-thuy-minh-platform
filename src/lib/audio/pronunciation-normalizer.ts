export const TTS_PRONUNCIATION_DICTIONARY = {
  IELTS: "eye eltz",
  TOEFL: "toe full",
  PTE: "P T E",
} as const;

const STANDALONE_IELTS_PATTERN = /\bIELTS\b/g;

export function normalizeForTTS(input: string): string {
  return input
    .replace(STANDALONE_IELTS_PATTERN, TTS_PRONUNCIATION_DICTIONARY.IELTS)
    .replace(/\bTOEFL\b/g, TTS_PRONUNCIATION_DICTIONARY.TOEFL)
    .replace(/\bPTE\b/g, TTS_PRONUNCIATION_DICTIONARY.PTE);
}

export function containsStandaloneRawIelts(input: string): boolean {
  return /\bIELTS\b/.test(input);
}

export function assertNoRawStandaloneIeltsInTtsPayload(payload: string) {
  if (containsStandaloneRawIelts(payload)) {
    throw new Error("TTS payload still contains standalone raw IELTS. Use normalizeForTTS before rendering.");
  }
}
