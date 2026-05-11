# IELTS Academic Listening Pack v1 Publish Report

Generated at: 2026-05-09T03:41:02.851Z
Input file: C:\Users\Admin\Downloads\ielts_academic_listening_pack_v1.zip
Mode: commit
Disclaimer: IELTS-style academic practice material. Not an official IELTS test.

## Checks performed

- Repository stack inspected: Next.js 14, Prisma SQLite, file-based question-bank imports, public/static audio delivery.
- Zip extracted to `tmp/import_ielts_listening_pack_v1`.
- MANIFEST.json, validation_report.json, verification_report.md, and PREVIEW.md were read from the pack.
- JSONL was parsed and counted independently of the provided validation report.
- Audio MP3 existence and non-empty file size were checked.
- Transcript, answer key, verification evidence, section mapping, and disclaimer were preserved.

## Counts expected vs actual

| Item | Expected | Actual |
| --- | ---: | ---: |
| Listening tests | 75 | 75 |
| Listening sections | 300 | 300 |
| Listening questions | 3000 | 3000 |
| Section 1 questions | 750 | 750 |
| Section 2 questions | 750 | 750 |
| Section 3 questions | 750 | 750 |
| Section 4 questions | 750 | 750 |
| MP3 audio files | 300 | 300 |
| Transcripts | 300 | 300 |
| Answer keys | 3000 | 3000 |
| Verification evidence items | 3000 | 3000 |

## Import summary

```json
{
  "testsImported": 75,
  "sectionsImported": 300,
  "questionsImported": 3000,
  "audioFilesImported": 300,
  "transcriptsImported": 300,
  "answerKeysImported": 3000,
  "verificationItemsImported": 3000,
  "skippedExisting": 3000,
  "errors": []
}
```

## Files changed by commit mode

- `data/imports/ielts-academic-listening-pack-v1/imported-question-bank.json`
- `data/imports/ielts-academic-listening-pack-v1/tests.json`
- `data/imports/ielts-academic-listening-pack-v1/sections.json`
- `data/imports/ielts-academic-listening-pack-v1/validation-summary.json`
- `public/imported/ielts-academic-listening-pack-v1/audio/*.mp3`
- `scripts/import_ielts_listening_pack_v1.ts`
- `scripts/rollback_ielts_listening_pack_v1.ts`
- `docs/publish_ielts_listening_pack_v1_report.md`

## Database/storage changes

No Prisma migration was required. The platform already supports file-based imports and public static audio. Audio was copied to the repo public static folder, not stored in SQLite.

## Commands run

- `tsx scripts/import_ielts_listening_pack_v1.ts --source=C:\Users\Admin\Downloads\ielts_academic_listening_pack_v1.zip --commit`

## Test results

- Pack committed after validation passed.

## Known limitations

- Audio is synthetic TTS from the pack, not human-recorded official IELTS audio.
- This pack is IELTS Academic-style practice material, not official IELTS content.
- Learner views should keep transcripts and answer keys hidden until submission/review mode; admin views may inspect them.

## Rollback instructions

Run:

```bash
npm run import:listening-pack-v1:rollback
npm run content:audit:ielts
npm run audit:ielts-practice-readiness
```

Rollback removes only this pack's import folder and this pack's copied public audio folder. It does not touch other platform data.

## Validation errors

None.

## Validation warnings

None.

## Post-publish verification update

Updated at: 2026-05-09T13:17:14

Final platform counts after audit:

- Total imported/scanned: 5,191
- Total KEEP / published by strict audit: 3,376
- Listening total: 3,320
- Listening KEEP / published: 3,000
- Listening blocked/needs repair from older content: 320
- Reading published: 336
- Writing published: 16
- Speaking published: 24

Final pack-specific checks:

- Pack tests imported: 75
- Pack sections imported: 300
- Pack questions imported: 3,000
- Pack audio files imported: 300
- Pack transcripts imported: 300
- Pack answer keys imported: 3,000
- Pack verification evidence imported: 3,000
- Auto-QA status for this pack: 3,000 / 3,000 ready_for_publish
- Admin endpoint: /api/admin/listening-pack-v1
- Admin UI: /admin/listening-pack-v1
- Audio smoke check: /imported/ielts-academic-listening-pack-v1/audio/ALT-0001_section_1.mp3 returned Content-Type audio/mpeg and Content-Length 900354.

Final verification commands run:

- 
pm run import:listening-pack-v1 -- --source=C:\Users\Admin\Downloads\ielts_academic_listening_pack_v1.zip --dry-run
- 
pm run import:listening-pack-v1 -- --source=C:\Users\Admin\Downloads\ielts_academic_listening_pack_v1.zip --commit
- 
pm run content:audit:ielts
- 
pm run content:audit:listening
- 
pm run audit:ielts-practice-readiness
- 
pm run content:auto-qa
- 
pm run test:content-gates
- 
pm run test:auto-qa
- 
pm run typecheck
- 
pm run lint
- 
px prisma validate
- 
pm run build
- docker compose up -d --build ielts-platform

Final test results:

- 	est:content-gates: passed
- 	est:auto-qa: passed
- 	ypecheck: passed
- lint: passed with no ESLint warnings/errors
- prisma validate: passed
- uild: passed after increasing staticPageGenerationTimeout to 180 seconds for the larger content bank
- /api/health: healthy
- /api/admin/listening-pack-v1: returned 75 tests, 300 sections, 3000 questions, 300 audio files

## Audio quality follow-up marker

Updated: 2026-05-09T14:57:15

The Listening Pack v1 audio has been marked as 
eeds_gpt_rerender with priority starred_high_priority.

Reason: current espeak synthetic voice quality is not natural/standard enough for serious IELTS Listening practice.

Important: question prompts, answer keys, transcripts, evidence, metadata, and section mapping were not changed. Only metadata markers were added so the next audio pipeline can re-render the 300 section MP3 files with GPT/OpenAI TTS or another high-quality licensed TTS provider.

## GPT/OpenAI TTS Quality and Cost Note

Recorded at: 2026-05-09 15:02:35 +09:30

Decision: re-rendering Listening Pack v1 with OpenAI GPT/OpenAI TTS is recommended because the current synthetic voice is not natural enough for serious IELTS Listening practice.

Expected result: substantially more natural IELTS-style academic practice audio, while still clearly labelled as practice material and not official IELTS audio.

Estimated cost for the full 75-test / 300-section pack: about USD 35-45 base, or about USD 40-80 with retries, QA, and possible re-renders. Final cost depends on model, total duration, retry count, and OpenAI pricing at render time.

Recommended workflow: render one full test first, review the voice/accent/speed, then batch render all 300 sections after approval.
