import fs from "fs";
import path from "path";
import { synthesizeGoogleTtsMp3 } from "../src/lib/audio/google-tts-client";
import { normalizeForTTS } from "../src/lib/audio/pronunciation-normalizer";
import { buildSSMLFromText } from "../src/lib/audio/ssml-builder";

async function main() {
  const visibleTranscript = "Good morning. You are listening to IELTS Listening Section One.";
  const ttsText = normalizeForTTS(visibleTranscript);
  const ssml = buildSSMLFromText(visibleTranscript, { speakingRate: 0.92, pitch: 0, pauseAfterMs: 700 });
  const outputDir = path.join(process.cwd(), "public", "generated-audio", "ielts-listening");
  const outputPath = path.join(outputDir, "ielts-pronunciation-test-001.mp3");
  fs.mkdirSync(outputDir, { recursive: true });

  console.log("Visible transcript:");
  console.log(visibleTranscript);
  console.log("\nTTS text:");
  console.log(ttsText);
  console.log("\nFinal SSML:");
  console.log(ssml);

  try {
    const audio = await synthesizeGoogleTtsMp3({
      ssml,
      voice: {
        voiceKey: "narratorFemaleAU",
        languageCode: "en-AU",
        ssmlGender: "FEMALE",
        speakingRate: 0.92,
        pitch: 0,
      },
    });
    fs.writeFileSync(outputPath, audio);
    console.log("\nAudio created:");
    console.log(outputPath);
  } catch (error) {
    console.error("\nGoogle TTS render failed:");
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

main();
