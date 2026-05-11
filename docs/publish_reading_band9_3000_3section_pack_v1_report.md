# Reading Band 9.0 3-Section Pack Import Report

Generated at: 2026-05-10T12:27:32.109Z
Mode: commit
Source: D:\IELTS AI PLATFORM\ielts_academic_reading_band9_3000_3section_pack_v1.zip
Source pack: ielts_academic_reading_band9_3000_3section_pack_v1
SHA-256: ba7f2ed92ed3698697a07accc3065f1ddb420faefe24bdbd1b164b66b8207d85
SHA-256 matches expected: yes
Disclaimer: IELTS-style academic practice material. Not an official IELTS test.
Format note from source prompt: Official IELTS Academic Reading uses 3 sections/passages, 40 questions and 60 minutes.
Learner-facing safe note: IELTS Academic Reading practice format: 3 sections/passages, 40 questions and 60 minutes.

## Independent validation

Status: PASS
Tests: 3000
Sections/passages: 9000
Questions: 120000
Answer keys: 120000
Verification rows: 120000
Section question distribution: {"1":39000,"2":39000,"3":42000}
Missing answers: 0
Missing verification: 0
Duplicate question codes: 0
Word count min/max: 2491/2510

## Import selection

Selected tests: 3000
Selected questions: 120000
Requested status: published

## Import output

Import root: D:\IELTS AI PLATFORM\data\imports\ielts-academic-reading-band9-3000-3section-pack-v1
Written tests: 3000
Written sections/passages: 9000
Written questions: 120000
Question shards: 60
Passage shards: 60

## Safety gates

- This import is Reading-only; it does not create Listening, Writing, Speaking, audio, transcript, AI feedback, or affiliation claims.
- Source affiliation-like metadata is sanitized out of learner-facing question fields.
- Answer keys and explanations remain hidden before submit through existing learner DTO guards.
- Passages are stored in lazy passage shards to avoid loading 9,000 passages by default.
