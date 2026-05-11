# Listening Pack v1 Audio Re-render Note

Updated: 2026-05-09T14:57:15

Status: STARRED / HIGH PRIORITY / NEEDS GPT RERENDER

Pack: ielts_academic_listening_pack_v1

Reason:
Current synthetic voice quality is not natural or standard enough for serious IELTS Listening practice. The question content, transcript, answer key, evidence, section mapping, and metadata are preserved, but the MP3 audio should be rendered again using GPT/OpenAI TTS or another high-quality licensed TTS provider.

Do not change:
- question prompts
- answer keys
- transcripts
- verification evidence
- section/test mapping
- disclaimer

Target:
- Re-render all 300 section MP3 files.
- Keep object/audio paths stable if possible, or update sections.json, imported-question-bank.json, and public audio files together.
- Use the disclaimer: IELTS-style academic practice material. Not an official IELTS test.

Marker files/fields:
- data/imports/ielts-academic-listening-pack-v1/audio-rerender-request.json
- udioQualityStatus: needs_gpt_rerender
- udioRerenderPriority: starred_high_priority

Suggested next command/prompt:
Render all sections from data/imports/ielts-academic-listening-pack-v1/sections.json with OpenAI TTS, preserving transcripts and replacing/copying the 300 MP3 files in public/imported/ielts-academic-listening-pack-v1/audio only after successful validation.

## GPT/OpenAI TTS Quality and Cost Note

Recorded at: 2026-05-09 15:02:35 +09:30

Decision: re-rendering Listening Pack v1 with OpenAI GPT/OpenAI TTS is recommended because the current synthetic voice is not natural enough for serious IELTS Listening practice.

Expected result: substantially more natural IELTS-style academic practice audio, while still clearly labelled as practice material and not official IELTS audio.

Estimated cost for the full 75-test / 300-section pack: about USD 35-45 base, or about USD 40-80 with retries, QA, and possible re-renders. Final cost depends on model, total duration, retry count, and OpenAI pricing at render time.

Recommended workflow: render one full test first, review the voice/accent/speed, then batch render all 300 sections after approval.
