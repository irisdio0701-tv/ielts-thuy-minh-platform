# Listening Pack v1 GPT/OpenAI TTS Re-render Quality and Cost Note

Recorded at: 2026-05-09 15:02:35 +09:30

## Decision

The current Listening Pack v1 audio is marked for re-render. The existing voice is understandable but not natural enough for serious IELTS Listening practice.

## Expected quality improvement

Using OpenAI GPT/OpenAI TTS or another high-quality licensed synthetic TTS provider should be significantly better than the current synthetic voice.

Expected improvements:

- More natural IELTS-style pacing.
- Clearer pronunciation.
- Better exam-like rhythm.
- Better support for lecturer, narrator, interview, and dialogue style audio.
- Better student listening experience.

Important limitation:

- The audio should be treated as IELTS-style academic practice audio, not official IELTS/Cambridge audio.
- Do not clone real people's voices.
- Do not claim the audio is official IELTS recording.
- Use licensed synthetic voices only.

## Current package size

- 75 full Listening tests.
- 300 Listening sections.
- 3000 Listening questions.
- Approximate total audio length: 2250 to 3000 minutes depending on section duration.

## Estimated OpenAI TTS cost

Working estimate based on current OpenAI TTS pricing checked on 2026-05-09:

- Base estimate: about USD 35 to USD 45.
- Safer production estimate with retries, QA samples, and possible re-renders: about USD 40 to USD 80.

This is an estimate only. Final cost depends on the exact TTS model, final audio duration, retry count, and OpenAI pricing at render time.

## Recommended workflow

1. Render one full Listening test first, including all 4 sections.
2. Listen and approve voice, accent, speed, pacing, and dialogue quality.
3. Adjust prompt/voice mapping if needed.
4. Render the full 300-section pack only after the pilot test is accepted.
5. Preserve existing transcripts, answer keys, verification evidence, and section mapping.
6. Replace only audio files and audio metadata unless a transcript/audio mismatch is discovered.

## Target render standard

- Natural, clear, human-like synthetic speech.
- IELTS-style but not official IELTS branding.
- Suitable for academic listening practice.
- No background noise that reduces clarity.
- Multiple speaker styles where the section requires dialogue.
- Transcript-aligned audio.

## Status marker

- audioQualityStatus: needs_gpt_rerender
- audioRerenderPriority: starred_high_priority
- targetAudioEngine: OpenAI GPT/OpenAI TTS or equivalent licensed high-quality TTS provider
