# Wednesday Listening audio render plan

IELTS-style academic practice material. Not an official IELTS test.

## Target date

- Wednesday, 2026-05-13.

## Storage target

- Volume label: THANH BINH THAI
- Drive: D:
- Listening audio output directory: D:\IELTS AI PLATFORM\public\generated-audio\ielts-listening
- Public URL prefix: /generated-audio/ielts-listening
- Local upload directory for development storage: D:\IELTS AI PLATFORM\public\uploads

## Safety policy

- Do not fake audio.
- Do not auto-publish staged mocks.
- Do not approve audio unless validation passes.
- Rendered audio starts as review/completed render output and must pass audio QA before learner-ready use.
- Bulk render remains disabled unless an admin explicitly confirms cost.

## Render day checklist

1. Confirm Google ADC locally with `gcloud auth application-default login`.
2. Run `npm run listening:validate-existing-audio`.
3. Run a single Google TTS smoke render from the admin renderer or test script.
4. Check MP3 files appear in `D:\IELTS AI PLATFORM\public\generated-audio\ielts-listening`.
5. Run `npm run listening:ai-audio-qa`.
6. Only then consider bounded batch rendering.
7. Run `npm run release:verify` after audio QA.
