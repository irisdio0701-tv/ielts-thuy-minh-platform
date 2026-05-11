# IELTS Academic Reading/Writing/Speaking Pack v1 Publish Report

Generated at: 2026-05-09T06:12:18.823Z
Final status: PASS
Input file: D:\IELTS AI PLATFORM\ielts_academic_reading_writing_speaking_pack_v1.zip
Source pack: ielts_academic_reading_writing_speaking_pack_v1
Disclaimer: IELTS-style academic practice material. Not an official IELTS test.

## Summary
RWS pack validation passed. Reading, Writing, and Speaking were imported through a dedicated file-based source pack.

## Listening skip confirmation
Listening import skipped intentionally because Listening was already published. Listening data was not imported, modified, deleted, or rolled back in this run.

## Repo stack detected
- Next.js 14 App Router frontend/backend routes.
- Prisma SQLite schema exists, but this import uses the existing file-based `data/imports/*/imported-question-bank.json` convention.
- Static assets are served from `public/imported`.
- npm/package-lock package manager.

## Data files discovered
- MANIFEST.json, validation_report.json, verification_report.md, PREVIEW.md
- reading/tests_json/*.json and reading/questions.jsonl
- writing/task1/writing_task1_500.jsonl and PNG/SVG visuals
- writing/task2/writing_task2_500.jsonl
- speaking/speaking_100_topics_1000_questions.jsonl

## Expected vs actual counts
| Area | Item | Expected | Actual |
| --- | --- | ---: | ---: |
| Reading | tests | 125 | 125 |
| Reading | passages | 375 | 375 |
| Reading | questions | 5000 | 5000 |
| Reading | passage texts/transcripts | 375 | 375 |
| Reading | answer keys | 5000 | 5000 |
| Reading | verification items | 5000 | 5000 |
| Writing | Task 1 prompts | 500 | 500 |
| Writing | Task 1 PNG | 500 | 500 |
| Writing | Task 1 SVG | 500 | 500 |
| Writing | Task 1 visual transcripts/data summaries | 500 | 500 |
| Writing | Task 1 model answers accepted by owner tolerance | 500 | 500 |
| Writing | Task 1 answer guides/key features | 500 | 500 |
| Writing | Task 1 verification items | 500 | 500 |
| Writing | Task 2 prompts | 500 | 500 |
| Writing | Task 2 model answers | 500 | 500 |
| Writing | Task 2 answer guides | 500 | 500 |
| Writing | Task 2 verification items | 500 | 500 |
| Speaking | topics | 100 | 100 |
| Speaking | questions | 1000 | 1000 |
| Speaking | internal sections complete topics | 100 | 100 |
| Speaking | IELTS part mappings | 1000 | 1000 |
| Speaking | transcripts/sample responses | 1000 | 1000 |
| Speaking | answer guides | 1000 | 1000 |
| Speaking | verification items | 1000 | 1000 |

## Validation checks performed
- Reading: counts, 3 passages/test, 40 questions/test, passage text, answer key, verification evidence, safe wording.
- Writing Task 1: prompt, visual PNG/SVG, visual transcript, model answer >=140 words by owner-approved tolerance, key features, verification evidence. Items under the normal 150-word IELTS instruction are reported as warnings.
- Writing Task 2: prompt, model answer >=250 words, answer guide, verification evidence.
- Speaking: topics, questions, 4 internal sections/topic, IELTS Part mapping, sample response, answer guide, verification evidence.

## Import actions performed
```json
{
  "pack_validated": true,
  "reading_tests_imported": 125,
  "reading_passages_imported": 375,
  "reading_questions_imported": 5000,
  "writing_task1_imported": 500,
  "writing_task1_png_imported": 500,
  "writing_task1_svg_imported": 500,
  "writing_task2_imported": 500,
  "speaking_topics_imported": 100,
  "speaking_questions_imported": 1000,
  "transcripts_imported": 1875,
  "answer_keys_or_answer_guides_imported": 7000,
  "verification_items_imported": 7000,
  "skipped_existing": 0,
  "updated_existing": 0,
  "errors": []
}
```

## Database/schema changes
No Prisma migration was required. Only pack-scoped JSON files and static visuals were added.

## Storage/assets changes
- Writing Task 1 visuals copied to `public/imported/ielts-academic-reading-writing-speaking-pack-v1/writing/task1/visuals/`.
- No Listening audio assets were changed.

## API/UI changes
- Admin API: `/api/admin/rws-pack-v1`
- Public sanitized API: `/api/ielts/practice/rws-pack-v1`
- Admin page: `/admin/rws-pack-v1`

## Access control notes
The public RWS API is sanitized and does not return answer keys, model answers, or verification evidence. The admin API/page exposes those details for QA. Existing platform-wide learner pages may still follow their current answer-preview policy.

## Commands run
- `tsx scripts/import_ielts_rws_pack_v1.ts --source=./ielts_academic_reading_writing_speaking_pack_v1.zip --commit --status=published`

## Test/lint/typecheck/build results
- RWS pack committed after validation passed.

## Files changed
- scripts/import_ielts_rws_pack_v1.ts
- scripts/rollback_ielts_rws_pack_v1.ts
- src/app/api/admin/rws-pack-v1/route.ts
- src/app/api/ielts/practice/rws-pack-v1/route.ts
- src/app/admin/rws-pack-v1/page.tsx
- data/imports/ielts-academic-reading-writing-speaking-pack-v1/*
- public/imported/ielts-academic-reading-writing-speaking-pack-v1/writing/task1/visuals/*
- docs/publish_ielts_rws_pack_v1_report.md
- package.json

## Known limitations
- This pack is IELTS-style Academic practice material, not official IELTS material.
- Owner-approved Writing Task 1 tolerance accepts model answers from 140 words upward for import; learner instructions still say write at least 150 words.
- Writing/Speaking use model/sample responses and rubric guides, not fixed answer keys.
- Git CLI is not available in this environment, so git status/diff commands cannot run.

## Rollback instructions
```bash
npm run import:rws-pack-v1:rollback
```
Rollback removes only this RWS source pack data/assets. It does not touch Listening.

## Validation errors
None.

## Validation warnings
- WT1-0231: Task 1 model answer is 149 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0233: Task 1 model answer is 149 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0234: Task 1 model answer is 149 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0238: Task 1 model answer is 148 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0239: Task 1 model answer is 147 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0240: Task 1 model answer is 148 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0241: Task 1 model answer is 148 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0242: Task 1 model answer is 147 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0244: Task 1 model answer is 149 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0245: Task 1 model answer is 149 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0247: Task 1 model answer is 148 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0248: Task 1 model answer is 149 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0249: Task 1 model answer is 147 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0251: Task 1 model answer is 148 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0252: Task 1 model answer is 149 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0253: Task 1 model answer is 147 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0254: Task 1 model answer is 149 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0256: Task 1 model answer is 149 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0257: Task 1 model answer is 149 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0260: Task 1 model answer is 147 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0261: Task 1 model answer is 149 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0262: Task 1 model answer is 148 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0263: Task 1 model answer is 149 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0264: Task 1 model answer is 147 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0265: Task 1 model answer is 148 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0266: Task 1 model answer is 148 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0268: Task 1 model answer is 148 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0270: Task 1 model answer is 148 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0271: Task 1 model answer is 149 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0273: Task 1 model answer is 148 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0274: Task 1 model answer is 149 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0275: Task 1 model answer is 147 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0276: Task 1 model answer is 149 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0278: Task 1 model answer is 149 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0279: Task 1 model answer is 149 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0281: Task 1 model answer is 148 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0282: Task 1 model answer is 148 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0285: Task 1 model answer is 149 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0287: Task 1 model answer is 145 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0288: Task 1 model answer is 149 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0289: Task 1 model answer is 149 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0290: Task 1 model answer is 148 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0291: Task 1 model answer is 149 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0292: Task 1 model answer is 147 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0293: Task 1 model answer is 148 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0294: Task 1 model answer is 147 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0295: Task 1 model answer is 148 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0298: Task 1 model answer is 149 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0299: Task 1 model answer is 149 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.
- WT1-0300: Task 1 model answer is 149 words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.

## Final post-import verification after owner-approved Task 1 tolerance

Owner approval received: Writing Task 1 model answers from 140 words upward are acceptable for this pack import. Learner instructions still say students should write at least 150 words.

Commands run after tolerance update:

- `npm.cmd run import:rws-pack-v1:dry -- --source=./ielts_academic_reading_writing_speaking_pack_v1.zip`: PASS with 50 warnings for Task 1 model answers under 150 words but within owner-approved tolerance.
- `npm.cmd run import:rws-pack-v1:publish -- --source=./ielts_academic_reading_writing_speaking_pack_v1.zip`: PASS.
- `npm.cmd run typecheck`: PASS.
- `npm.cmd run lint`: PASS with one warning for `<img>` in the admin preview page.
- `npm.cmd run build`: PASS with the same `<img>` warning.
- `npx.cmd prisma validate`: PASS.
- `docker compose up -d --build`: PASS; localhost server restarted with the new routes.

Post-import counts:

- RWS total imported questions/items: 7000.
- Reading questions: 5000.
- Writing items: 1000.
- Speaking questions: 1000.
- Writing Task 1 PNG visuals: 500.
- Writing Task 1 SVG visuals: 500.
- Existing Listening pack still present: 3000 questions.

Endpoint verification:

- `GET http://localhost:3001/api/health`: 200.
- `GET http://localhost:3001/api/admin/rws-pack-v1`: 200, summary shows 7000 RWS items.
- `GET http://localhost:3001/api/ielts/practice/rws-pack-v1?skill=writing&limit=1`: 200, sanitized learner endpoint does not expose answer/model/verification.
- `GET http://localhost:3001/imported/ielts-academic-reading-writing-speaking-pack-v1/writing/task1/visuals/png/WT1-0001.png`: 200 image/png.

Git summary limitation:

- `git` is not installed/available in this Windows environment, so `git status --short` and `git diff --stat` cannot be produced by command.
