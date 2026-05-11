import fs from "fs";
import os from "os";
import path from "path";
import { mergeMp3Segments, type RenderedAudioSegment } from "../src/lib/audio/audio-merge";
import { validateMp3AudioFile } from "../src/lib/audio/audio-validation";
import { synthesizeGoogleTtsMp3 } from "../src/lib/audio/google-tts-client";
import { normalizeForTTS } from "../src/lib/audio/pronunciation-normalizer";
import { buildSSMLFromSpeakerTurn } from "../src/lib/audio/ssml-builder";
import { resolveVoiceConfig, type SpeakerTurn } from "../src/lib/audio/speaker-turns";

const turns: SpeakerTurn[] = [
  {
    id: "turn-001",
    speakerName: "Narrator",
    speakerRole: "narrator",
    text: "Good morning. You are listening to IELTS Listening Section One.",
    voiceKey: "narratorFemaleAU",
    pauseAfterMs: 900,
  },
  {
    id: "turn-002",
    speakerName: "Student",
    speakerRole: "student",
    text: "Good morning. I would like to ask about student accommodation.",
    voiceKey: "studentMaleAU",
    pauseAfterMs: 250,
  },
  {
    id: "turn-003",
    speakerName: "Officer",
    speakerRole: "officer",
    text: "Of course. Are you looking for a room on campus or something in the city?",
    voiceKey: "officerFemaleAU",
    pauseAfterMs: 250,
  },
  {
    id: "turn-004",
    speakerName: "Student",
    speakerRole: "student",
    text: "Preferably on campus, if there is anything available.",
    voiceKey: "studentMaleAU",
    pauseAfterMs: 250,
  },
  {
    id: "turn-005",
    speakerName: "Officer",
    speakerRole: "officer",
    text: "Let me check. We have a single room available from the fifteenth of July.",
    voiceKey: "officerFemaleAU",
    pauseAfterMs: 250,
  },
];

async function main() {
  const outputDir = path.join(process.cwd(), "public", "generated-audio", "ielts-listening");
  const outputPath = path.join(outputDir, "ielts-section-1-multispeaker-test-001.mp3");
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "ielts-section-1-multispeaker-"));
  const segments: RenderedAudioSegment[] = [];
  fs.mkdirSync(outputDir, { recursive: true });

  console.log("Visible transcript:");
  console.log(turns.map((turn) => `${turn.speakerName}: ${turn.text}`).join("\n"));
  console.log("\nTTS text:");
  console.log(turns.map((turn) => `${turn.speakerName}: ${normalizeForTTS(turn.text)}`).join("\n"));

  try {
    for (let index = 0; index < turns.length; index += 1) {
      const turn = turns[index];
      const voice = resolveVoiceConfig(turn);
      const ssml = buildSSMLFromSpeakerTurn(turn, { speakingRate: voice.speakingRate, pitch: voice.pitch, pauseAfterMs: 0 });
      if (index === 0) {
        console.log("\nFirst turn SSML:");
        console.log(ssml);
      }
      const audio = await synthesizeGoogleTtsMp3({ ssml, voice });
      const segmentPath = path.join(tempDir, `${String(index + 1).padStart(4, "0")}-${turn.speakerName}.mp3`);
      fs.writeFileSync(segmentPath, audio);
      segments.push({
        segmentIndex: index + 1,
        speakerName: turn.speakerName,
        speakerRole: turn.speakerRole,
        voiceKey: turn.voiceKey,
        characterCount: turn.text.length,
        filePath: segmentPath,
        pauseAfterMs: turn.pauseAfterMs || 250,
        renderStatus: "completed",
      });
    }
    await mergeMp3Segments({ renderId: "ielts-section-1-multispeaker-test-001", segments, outputPath });
    const validation = await validateMp3AudioFile({
      filePath: outputPath,
      publicUrl: "/generated-audio/ielts-listening/ielts-section-1-multispeaker-test-001.mp3",
      expectedTurnCount: turns.length,
      actualTurnCount: segments.length,
    });
    if (!validation.passed) throw new Error(`Merged MP3 validation failed: ${JSON.stringify(validation)}`);
    console.log("\nAudio created:");
    console.log(outputPath);
  } catch (error) {
    console.error("\nGoogle TTS multispeaker render failed:");
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

main();
