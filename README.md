# IELTS AI Practice Platform

Built from the provided IELTS planning packs and web-building packs.

Core rules implemented in the scaffold:

- Do not build AI Teacher yet.
- Never call any score an official IELTS score.
- Always label results as "Estimated IELTS-style Band" or "Estimated IELTS-style score".
- Import is not publish.
- Student pages only show publication_status = "published".
- Imported/generated content starts as draft_for_human_review or synthetic_draft_needs_review.
- Large virtual datasets are generated/imported gradually through manifests, never all at once.

Setup:

1. npm install
2. copy .env.example .env
3. npm run prisma:generate
4. npm run seed:demo
5. npm run dev

Open http://localhost:3000.

Student routes:
/dashboard, /onboarding, /placement, /question-bank, /practice, /practice/reading, /practice/listening, /practice/writing, /practice/speaking, /mock-test, /writing-correction, /speaking-examiner, /review-center, /study-plan, /practice-queue, /book-library, /vocabulary

Admin routes:
/admin, /admin/content, /admin/content/reading, /admin/content/listening, /admin/content/writing, /admin/content/speaking, /admin/content/vocab, /admin/students, /admin/submissions, /admin/scoring, /admin/reports, /admin/settings

Import drop zone:
data/imports/reading/ielts_reading_questions_1000.jsonl
data/imports/listening/ielts_listening_questions_1000.jsonl
data/imports/writing/ielts_writing_prompts_5000.jsonl
data/imports/speaking/ielts_speaking_topic_sets_10000.jsonl
data/imports/vocab/ielts_vocab_seed_30000.jsonl
data/imports/listening_audio/audio_manifest.json

Run npm run import:ielts-all and npm run validate:content after adding source files.

Production recommendation: Vercel frontend, Supabase PostgreSQL, Supabase/S3 storage, Render/VPS workers for heavy import/audio jobs.
