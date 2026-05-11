# Auto-QA Batch Approval Report

Updated: 2026-05-09 12:05:17 +09:30

## Summary
- Total scanned: 2,111
- Ready for publish: 252
- Needs review: 631
- Blocked: 1,228
- Low risk: 329
- Medium risk: 631
- High risk: 1,151

## Skill breakdown
- Reading: 1,532 total; 214 ready; 327 needs review; 991 blocked.
- Listening: 320 total; 5 ready; 257 needs review; 58 blocked.
- Writing: 77 total; 8 ready; 11 needs review; 58 blocked.
- Speaking: 182 total; 25 ready; 36 needs review; 121 blocked.

## Implemented safety model
- draft -> auto_qa_pending -> auto_qa_passed/auto_qa_failed -> ready_for_publish or blocked/needs review.
- Batch publish requires admin/super admin plus explicit confirmation.
- Backend publish guard checks status, auto QA pass or human approval, source, answer/rubric, evidence, risk score, and publish block flags.
- trusted_auto_publish is disabled by default.

## Validation commands
- npm run test:auto-qa: passed.
- npm run typecheck: passed.
- npm run lint: passed.
- npm run build: passed.

## Manual next steps
- Backup production database.
- Apply migration with npx prisma migrate deploy.
- Set CONTENT_PUBLISH_MODE=auto_qa_batch_approval in production.
- Open /admin/content-batch-approval and publish only batches you approve.
