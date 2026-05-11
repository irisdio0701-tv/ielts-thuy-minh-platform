import { readFileSync } from "fs";
import { join } from "path";
import { mergeMp3Segments } from "../src/lib/audio/audio-merge";
import { normalizeForTTS, containsStandaloneRawIelts } from "../src/lib/audio/pronunciation-normalizer";
import { buildSSMLFromSpeakerTurn, buildSSMLFromText } from "../src/lib/audio/ssml-builder";
import { createSpeakerTurnsFromVisibleTranscript, validateSpeakerTurns } from "../src/lib/audio/speaker-turns";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function main() {
  const pronunciationCases = [
    ["IELTS", "eye eltz"],
    ["IELTS Listening Section One", "eye eltz Listening Section One"],
    ["This IELTS test is for IELTS candidates.", "This eye eltz test is for eye eltz candidates."],
    ["MYIELTSTEST", "MYIELTSTEST"],
    ["The IELTS-based practice set", "The eye eltz-based practice set"],
  ];
  for (const [input, expected] of pronunciationCases) {
    assert(normalizeForTTS(input) === expected, `normalizeForTTS failed for ${input}`);
  }

  const ssml = buildSSMLFromText("Good morning. You are listening to IELTS Listening Section One.", { pauseAfterMs: 700 });
  assert(ssml.startsWith("<speak>") && ssml.endsWith("</speak>"), "SSML must be wrapped in speak tags.");
  assert(ssml.includes("eye eltz"), "SSML must include eye eltz when source contains IELTS.");
  assert(!containsStandaloneRawIelts(ssml), "Final TTS payload must not contain standalone raw IELTS.");
  assert(ssml.includes("&amp;") === false, "Unnecessary XML escaping should not appear in simple text.");

  const escaped = buildSSMLFromText("IELTS & academic <practice>", { pauseAfterMs: 250 });
  assert(escaped.includes("&amp;") && escaped.includes("&lt;practice&gt;"), "SSML builder must escape XML characters.");
  assert(!containsStandaloneRawIelts(escaped), "Escaped TTS payload must not contain standalone raw IELTS.");

  const turns = createSpeakerTurnsFromVisibleTranscript([
    "Narrator: Good morning. You are listening to IELTS Listening Section One.",
    "Student: Good morning. I would like to ask about accommodation.",
    "Officer: Of course. Are you looking for a room on campus?",
  ].join("\n"), 1);
  const validation = validateSpeakerTurns(1, turns);
  assert(validation.ok, `Section 1 speaker turn validation failed: ${validation.errors.join("; ")}`);
  const turnSsml = buildSSMLFromSpeakerTurn(turns[0], { pauseAfterMs: 900 });
  assert(turnSsml.includes("eye eltz"), "Speaker turn SSML must normalize IELTS.");
  assert(!containsStandaloneRawIelts(turnSsml), "Speaker turn TTS payload must not contain raw IELTS.");

  const badTurns = [{ speakerName: "Only One", speakerRole: "speaker", text: "Hello", voiceKey: "studentMaleAU" }];
  assert(!validateSpeakerTurns(1, badTurns).ok, "Section 1 must reject one-speaker conversation.");

  const routeSource = readFileSync(join(process.cwd(), "src/app/api/admin/audio/render-ielts-listening/route.ts"), "utf8");
  assert(routeSource.includes("requireAnyRole([\"admin\", \"super_admin\"])"), "Render endpoint must be admin-only.");
  assert(!routeSource.includes("GOOGLE_APPLICATION_CREDENTIALS"), "Route must not ask for GOOGLE_APPLICATION_CREDENTIALS.");
  assert(!routeSource.includes("keyFilename"), "Route must not use service account keyFilename.");

  const clientSource = readFileSync(join(process.cwd(), "src/lib/audio/google-tts-client.ts"), "utf8");
  assert(clientSource.includes("new textToSpeech.TextToSpeechClient()"), "Google client must rely on ADC default constructor.");
  assert(!clientSource.includes("keyFilename"), "Google TTS client must not use service account key files.");
  assert(!clientSource.includes("credentials:"), "Google TTS client must not pass raw credentials.");

  const mergeSource = readFileSync(join(process.cwd(), "src/lib/audio/audio-merge.ts"), "utf8");
  assert(mergeSource.includes("ffmpeg-static"), "Merge pipeline must use ffmpeg-static.");
  assert(typeof mergeMp3Segments === "function", "mergeMp3Segments must be exported.");

  console.log("Google IELTS TTS renderer tests passed.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
