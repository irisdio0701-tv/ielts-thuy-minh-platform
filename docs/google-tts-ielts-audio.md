# Google Cloud TTS IELTS Listening Audio

This platform uses Google Cloud Text-to-Speech for backend-only IELTS-style Listening audio rendering.

Disclaimer: IELTS-style academic practice material. Not an official IELTS test.

## Setup

Use Application Default Credentials. Do not use service account JSON keys.

```powershell
gcloud init
gcloud auth application-default login
gcloud services enable texttospeech.googleapis.com
npm.cmd i @google-cloud/text-to-speech ffmpeg-static
```

Project ID used for local development:

```text
project-c1189827-ee2b-4f76-bcc
```

The Google client is created with:

```ts
new textToSpeech.TextToSpeechClient()
```

No `keyFilename`, raw credentials, or frontend API key is used.

## Local test commands

Single-speaker pronunciation test:

```powershell
node scripts/test-google-tts-ielts.js
```

Multi-speaker Section 1 test:

```powershell
node scripts/test-google-tts-ielts-multispeaker.js
```

Automated safety tests that do not call Google:

```powershell
npm.cmd run test:google-tts-ielts
```

## Admin render endpoint

```http
POST /api/admin/audio/render-ielts-listening
```

The endpoint is admin-only and runs on the backend. The browser never calls Google Cloud directly.

Minimum render body:

```json
{
  "action": "render",
  "section": 1,
  "title": "IELTS Listening Section 1 - Accommodation Enquiry",
  "visibleTranscript": "Narrator: Good morning. You are listening to IELTS Listening Section One.",
  "speakerTurns": [
    {
      "speakerName": "Narrator",
      "speakerRole": "narrator",
      "text": "Good morning. You are listening to IELTS Listening Section One.",
      "voiceKey": "narratorFemaleAU",
      "pauseAfterMs": 900
    },
    {
      "speakerName": "Student",
      "speakerRole": "student",
      "text": "Good morning. I would like to ask about student accommodation.",
      "voiceKey": "studentMaleAU",
      "pauseAfterMs": 250
    },
    {
      "speakerName": "Officer",
      "speakerRole": "officer",
      "text": "Of course. Are you looking for a room on campus?",
      "voiceKey": "officerFemaleAU",
      "pauseAfterMs": 250
    }
  ],
  "settings": {
    "audioEncoding": "MP3",
    "defaultLanguageCode": "en-AU",
    "defaultSpeakingRate": 0.94,
    "defaultPitch": 0
  }
}
```

Publish a completed render:

```json
{
  "action": "publish",
  "audioId": "render-id"
}
```

Publishing audio does not publish mock tests.

## Pronunciation normalization

Visible transcript stays unchanged:

```text
IELTS
```

Text sent to Google TTS is normalized:

```text
eye eltz
```

The central function is:

```ts
normalizeForTTS(input)
```

Rules:

- Standalone `IELTS` becomes `eye eltz`.
- `TOEFL` becomes `toe full`.
- `PTE` becomes `P T E`.
- Embedded words such as `MYIELTSTEST` are not changed.
- Visible transcripts are not mutated.
- Final SSML payloads are tested to ensure no standalone raw `IELTS` is sent to Google.

## Multi-speaker rendering

Each speaker turn is rendered separately with its own voice role:

- `narratorFemaleAU`
- `studentMaleAU`
- `studentFemaleAU`
- `officerFemaleAU`
- `tutorMaleGB`
- `tutorFemaleGB`
- `lecturerMaleGB`
- `lecturerFemaleAU`

The renderer:

1. validates speaker turns,
2. normalizes text for TTS,
3. builds SSML,
4. renders each turn as a segment,
5. inserts silence with `ffmpeg-static`,
6. merges segments into one MP3,
7. validates the final MP3,
8. stores metadata in existing audio tables.

## Output folder

Development MP3 files are saved to:

```text
public/generated-audio/ielts-listening/
```

Public URL pattern:

```text
/generated-audio/ielts-listening/<file>.mp3
```

## Validation

The system validates:

- section value,
- title,
- visible transcript,
- speaker turn structure,
- section speaker count rules,
- voice key support,
- TTS cost threshold,
- final MP3 exists,
- final MP3 size is greater than zero,
- duration is greater than zero,
- heuristic non-silent audio,
- browser-playable local URL.

## Cost protection

Defaults:

- single render confirmation threshold: `GOOGLE_TTS_MAX_CHARS_PER_REQUEST=4500`
- hard limit: `50000` TTS characters
- bulk rendering disabled by default
- duplicate rendering blocked unless re-render is explicitly requested

## Troubleshooting

Missing ADC:

```text
Google Application Default Credentials are not configured. Run:
gcloud auth application-default login
```

API disabled:

```text
Cloud Text-to-Speech API is not enabled. Run:
gcloud services enable texttospeech.googleapis.com
```

Quota or billing:

```text
Google TTS quota exceeded or billing issue. Check Google Cloud Billing and quota.
```

FFmpeg missing:

```text
Audio merge dependency is unavailable. Install ffmpeg-static or configure FFmpeg path.
```

## Security notes

- No Google credentials are exposed to frontend code.
- No service account JSON key is used.
- No ADC file is copied into the repository.
- No access token is stored in the database.
- Admin render actions are logged through the platform audit log.
- Generated content must remain original IELTS-style practice material.
