import { IELTS_PAUSE_MS } from "./ssml-builder";

export type IeltsListeningSectionNumber = 1 | 2 | 3 | 4;

export type GoogleVoiceGender = "MALE" | "FEMALE" | "NEUTRAL";

export type VoiceConfig = {
  voiceKey: string;
  languageCode: string;
  ssmlGender: GoogleVoiceGender;
  name?: string;
  speakingRate: number;
  pitch: number;
};

export type SpeakerTurn = {
  id?: string;
  speakerName: string;
  speakerRole: string;
  text: string;
  voiceKey: string;
  pauseAfterMs?: number;
  languageCode?: string;
  ssmlGender?: GoogleVoiceGender;
  speakingRate?: number;
  pitch?: number;
};

export const GOOGLE_TTS_VOICE_MAP: Record<string, VoiceConfig> = {
  narratorFemaleAU: { voiceKey: "narratorFemaleAU", languageCode: "en-AU", ssmlGender: "FEMALE", speakingRate: 0.92, pitch: 0 },
  studentMaleAU: { voiceKey: "studentMaleAU", languageCode: "en-AU", ssmlGender: "MALE", speakingRate: 0.96, pitch: 0 },
  studentFemaleAU: { voiceKey: "studentFemaleAU", languageCode: "en-AU", ssmlGender: "FEMALE", speakingRate: 0.96, pitch: 0 },
  officerFemaleAU: { voiceKey: "officerFemaleAU", languageCode: "en-AU", ssmlGender: "FEMALE", speakingRate: 0.94, pitch: 0 },
  tutorMaleGB: { voiceKey: "tutorMaleGB", languageCode: "en-GB", ssmlGender: "MALE", speakingRate: 0.92, pitch: -1 },
  tutorFemaleGB: { voiceKey: "tutorFemaleGB", languageCode: "en-GB", ssmlGender: "FEMALE", speakingRate: 0.92, pitch: 0 },
  lecturerMaleGB: { voiceKey: "lecturerMaleGB", languageCode: "en-GB", ssmlGender: "MALE", speakingRate: 0.88, pitch: -1 },
  lecturerFemaleAU: { voiceKey: "lecturerFemaleAU", languageCode: "en-AU", ssmlGender: "FEMALE", speakingRate: 0.88, pitch: 0 },
};

function normalizeSpeakerName(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

function labelledLine(line: string) {
  const match = line.match(/^\s*([A-Za-z][A-Za-z0-9 .'-]{0,40})\s*:\s+(.+)$/);
  if (!match) return null;
  return { speakerName: normalizeSpeakerName(match[1]), text: match[2].trim() };
}

function defaultVoiceKeyForSpeaker(index: number, section: IeltsListeningSectionNumber, speakerName: string) {
  const lower = speakerName.toLowerCase();
  if (lower.includes("narrator")) return "narratorFemaleAU";
  if (section === 1) return index % 2 === 0 ? "studentMaleAU" : "officerFemaleAU";
  if (section === 2) return "narratorFemaleAU";
  if (section === 3) return ["studentFemaleAU", "studentMaleAU", "tutorMaleGB", "tutorFemaleGB"][index] || "studentFemaleAU";
  return "lecturerFemaleAU";
}

function defaultPauseForSection(section: IeltsListeningSectionNumber, role: string) {
  if (role === "narrator") return IELTS_PAUSE_MS.sectionTransition;
  if (section === 1 || section === 3) return IELTS_PAUSE_MS.shortDialogue;
  if (section === 4) return IELTS_PAUSE_MS.longAcademicLecture;
  return IELTS_PAUSE_MS.normalInstruction;
}

export function createSpeakerTurnsFromVisibleTranscript(visibleTranscript: string, section: IeltsListeningSectionNumber): SpeakerTurn[] {
  const turns: SpeakerTurn[] = [];
  let fallbackIndex = 0;
  for (const rawLine of visibleTranscript.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const labelled = labelledLine(line);
    const speakerName = labelled?.speakerName || (section === 4 ? "Lecturer" : section === 2 ? "Speaker" : `Speaker ${String.fromCharCode(65 + fallbackIndex)}`);
    const text = labelled?.text || line;
    const speakerIndex = turns.findIndex((turn) => turn.speakerName.toLowerCase() === speakerName.toLowerCase());
    const index = speakerIndex >= 0 ? speakerIndex : fallbackIndex++;
    const speakerRole = speakerName.toLowerCase().includes("narrator")
      ? "narrator"
      : section === 4 ? "lecturer" : section === 2 ? "speaker" : "speaker";
    turns.push({
      id: `turn-${String(turns.length + 1).padStart(3, "0")}`,
      speakerName,
      speakerRole,
      text,
      voiceKey: defaultVoiceKeyForSpeaker(index, section, speakerName),
      pauseAfterMs: defaultPauseForSection(section, speakerRole),
    });
  }
  return turns;
}

export function resolveVoiceConfig(turn: SpeakerTurn, settings?: { defaultLanguageCode?: string; defaultSpeakingRate?: number; defaultPitch?: number }) {
  const base = GOOGLE_TTS_VOICE_MAP[turn.voiceKey];
  if (!base) throw new Error(`Unsupported voiceKey: ${turn.voiceKey}`);
  return {
    ...base,
    languageCode: turn.languageCode || base.languageCode || settings?.defaultLanguageCode || "en-AU",
    ssmlGender: turn.ssmlGender || base.ssmlGender,
    speakingRate: turn.speakingRate ?? settings?.defaultSpeakingRate ?? base.speakingRate,
    pitch: turn.pitch ?? settings?.defaultPitch ?? base.pitch,
  };
}

function sectionParticipantBounds(section: IeltsListeningSectionNumber) {
  if (section === 1) return { min: 2, max: 2, label: "Section 1 casual conversation" };
  if (section === 2) return { min: 1, max: 1, label: "Section 2 public information monologue" };
  if (section === 3) return { min: 2, max: 4, label: "Section 3 academic conversation" };
  return { min: 1, max: 1, label: "Section 4 academic lecture monologue" };
}

export function validateSpeakerTurns(section: IeltsListeningSectionNumber, speakerTurns: SpeakerTurn[]) {
  const errors: string[] = [];
  if (![1, 2, 3, 4].includes(section)) errors.push("section must be 1, 2, 3, or 4.");
  if (!speakerTurns.length) errors.push("speakerTurns are required.");
  speakerTurns.forEach((turn, index) => {
    if (!turn.speakerName?.trim()) errors.push(`speakerTurns[${index}].speakerName is required.`);
    if (!turn.text?.trim()) errors.push(`speakerTurns[${index}].text is required.`);
    if (!turn.voiceKey?.trim()) errors.push(`speakerTurns[${index}].voiceKey is required.`);
    if (turn.voiceKey && !GOOGLE_TTS_VOICE_MAP[turn.voiceKey]) errors.push(`speakerTurns[${index}].voiceKey is unsupported: ${turn.voiceKey}.`);
  });
  const participantNames = new Set(
    speakerTurns
      .filter((turn) => turn.speakerRole !== "narrator")
      .map((turn) => turn.speakerName.trim().toLowerCase())
      .filter(Boolean),
  );
  const bounds = sectionParticipantBounds(section);
  if (participantNames.size < bounds.min || participantNames.size > bounds.max) {
    errors.push(`${bounds.label} requires ${bounds.min === bounds.max ? bounds.min : `${bounds.min}-${bounds.max}`} non-narrator speaker(s); found ${participantNames.size}.`);
  }
  return { ok: errors.length === 0, errors, participantCount: participantNames.size, speakerCount: new Set(speakerTurns.map((turn) => turn.speakerName.trim().toLowerCase())).size };
}

export function visibleTranscriptFromTurns(speakerTurns: SpeakerTurn[]) {
  return speakerTurns.map((turn) => `${turn.speakerName}: ${turn.text}`).join("\n");
}
