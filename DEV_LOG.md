# DEV_LOG.md

Updated: 2026-05-09T13:17:14

## IELTS Academic Listening Pack v1 publish

Implemented:
- scripts/import_ielts_listening_pack_v1.ts
- scripts/rollback_ielts_listening_pack_v1.ts
- package scripts for dry-run, publish, rollback
- src/app/api/admin/listening-pack-v1/route.ts
- src/app/admin/listening-pack-v1/page.tsx
- QA gate fixes for safe disclaimer and valid short IELTS Listening completion prompts
- Next build timeout increased to support larger static route generation

Commands run and passed:
- dry-run import
- commit import
- content audit
- listening audit
- practice readiness audit
- auto-QA
- content gate tests
- auto-QA tests
- typecheck
- lint
- prisma validate
- production build
- Docker rebuild/restart
- health/API/audio smoke checks

Important note:
- The pack is labelled exactly as practice material: IELTS-style academic practice material. Not an official IELTS test.
- No old data was deleted.
- Import is idempotent; rerun skipped 3,000 existing question IDs and rewrote the same source pack deterministically.
