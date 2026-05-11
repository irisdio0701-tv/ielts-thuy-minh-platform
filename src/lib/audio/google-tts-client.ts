import textToSpeech from "@google-cloud/text-to-speech";
import type { VoiceConfig } from "./speaker-turns";

type GoogleTtsClient = InstanceType<typeof textToSpeech.TextToSpeechClient>;

export type GoogleTtsRenderInput = {
  ssml: string;
  voice: VoiceConfig;
};

let client: GoogleTtsClient | null = null;

function getClient() {
  if (!client) {
    client = new textToSpeech.TextToSpeechClient();
  }
  return client;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function friendlyGoogleTtsError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  if (/Could not load the default credentials|default credentials|ADC|application default/i.test(message)) {
    return "Google Application Default Credentials are not configured. Run: gcloud auth application-default login";
  }
  if (/PERMISSION_DENIED|SERVICE_DISABLED|API .* disabled|texttospeech.googleapis.com/i.test(message)) {
    return "Cloud Text-to-Speech API is not enabled or access is denied. Run: gcloud services enable texttospeech.googleapis.com";
  }
  if (/RESOURCE_EXHAUSTED|quota|billing/i.test(message)) {
    return "Google TTS quota exceeded or billing issue. Check Google Cloud Billing and quota.";
  }
  if (/INVALID_ARGUMENT|SSML|speak/i.test(message)) {
    return "Generated SSML is invalid. Check sanitized text and break tags.";
  }
  if (/voice/i.test(message) && /not|invalid|unsupported|unavailable/i.test(message)) {
    return "Requested Google TTS voice is unavailable. Use languageCode and ssmlGender fallback or choose another voice.";
  }
  return message;
}

function isTransient(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return /UNAVAILABLE|DEADLINE_EXCEEDED|ECONNRESET|ETIMEDOUT|socket|network/i.test(message);
}

export async function synthesizeGoogleTtsMp3(input: GoogleTtsRenderInput, maxAttempts = 3): Promise<Buffer> {
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const [response] = await getClient().synthesizeSpeech({
        input: { ssml: input.ssml },
        voice: {
          languageCode: input.voice.languageCode,
          name: input.voice.name,
          ssmlGender: input.voice.ssmlGender as never,
        },
        audioConfig: {
          audioEncoding: "MP3",
          speakingRate: input.voice.speakingRate,
          pitch: input.voice.pitch,
        },
      });
      if (!response.audioContent) throw new Error("Google TTS returned empty audio content.");
      return Buffer.isBuffer(response.audioContent) ? response.audioContent : Buffer.from(response.audioContent as Uint8Array);
    } catch (error) {
      lastError = error;
      if (attempt >= maxAttempts || !isTransient(error)) break;
      await sleep(250 * attempt);
    }
  }
  throw new Error(friendlyGoogleTtsError(lastError));
}
