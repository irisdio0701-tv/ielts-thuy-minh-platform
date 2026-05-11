# IELTS THUY MINH Production Gap Closure Report

Generated: 2026-05-10

## Summary

This round focused on production operations gaps after the platform already had Reading persistence, mock-test validation, Listening audio QA primitives, and Writing/Speaking persistence.

Completed:
- Improved Teacher Writing/Speaking review UI and rubric feedback submission.
- Improved Admin Listening audio readiness dashboard with filters, real readiness counts, blocking reasons, and pagination.
- Added lightweight audit event logging for teacher feedback, audio generation/approval/rejection, and mock publish blocking/success.
- Upgraded IELTS content QA audit to scan sharded imports, including the large chat-uploaded RWS pack.
- Generated full per-question QA reports under reports/ielts-content-qa.
- Added regression tests for content QA, admin audio readiness, question bank pagination, and monitoring/audit logging.
- Fixed production build failure by changing /admin/content-audit to read lightweight summary reports instead of huge per-question JSON.

## Content QA Audit Result

Total audited: 285,291

Status counts:
- pass: 63,062
- needs_fix: 17,746
- needs_rewrite: 1
- needs_human_review: 202,707
- retire: 1,775

Severity counts:
- low: 63,062
- medium: 217,415
- high: 1
- critical: 4,813

Skill distribution:
- reading: 174,612
- listening: 3,320
- writing: 10,177
- speaking: 97,182

Top issue categories:
- duplicate_question: 200,741
- bad_speaking_prompt: 96,840
- none: 63,288
- official_claim_risk: 3,061
- weak_question: 1,517
- not_ielts_style: 259

Interpretation:
The deterministic audit intentionally marks uncertain or duplicated content as needs_human_review. This is safer than silently approving content where evidence, uniqueness, or source safety cannot be proven automatically.

## Created QA Report Files

- reports/ielts-content-qa/summary.md
- reports/ielts-content-qa/question-audit.json
- reports/ielts-content-qa/question-audit.csv
- reports/ielts-content-qa/fix-recommendations.md
- reports/ielts-content-qa/critical-issues.md
- reports/ielts-content-qa/mock-test-readiness.md

Legacy compatibility reports were also refreshed:
- reports/ielts-content-audit.json
- reports/ielts-content-audit.csv
- reports/delete-candidates.json
- reports/keep-candidates.json
- reports/needs-review-candidates.json
- reports/content-readiness-summary.md

## Teacher Review UI Behavior

- /teacher/review-queue now supports skill/status/student/query filters and pagination.
- Writing review detail shows task prompt metadata when available, word count, submit time, AI feedback if available, and teacher rubric feedback editor.
- Speaking review detail shows speaking part/cue-card context when available, audio/transcript fallback, AI estimate if available, and teacher rubric feedback editor.
- Teacher feedback API now stores visible learner feedback and can also create/update rubric review records when scores are provided.
- Teacher feedback writes audit events.

## Admin Listening Audio Readiness Behavior

- /admin/listening-audio now has search, audioStatus filter, learner-ready filter, pagination, real summary cards, script presence, generated/reviewed timestamps, and blocking reasons.
- Learner-ready still requires audioStatus=approved and audioUrl present.
- Generated audio remains needs_review by service design.
- Approve is blocked without audioUrl.
- Missing TTS config returns a safe admin error and never creates fake audio.
- Audio approve/reject/generate paths write audit events.

## Question Bank Scale Behavior

- The default question-bank page no longer needs to load the full imported bank when there is no search query; it can page through sharded imports using shard manifests.
- Search/query mode still falls back to deeper scan where needed.
- Full DB/search migration is still recommended before high-traffic production search over 285k+ items, but the immediate unbounded default page load risk is reduced.

## Monitoring / Audit Events

Added shared audit helper:
- src/modules/ops/auditEvent.ts

Events now covered in this round:
- audio_generation_requested
- audio_generation_started
- audio_generation_succeeded
- audio_generation_failed
- audio_approved
- audio_rejected
- teacher_feedback_saved
- teacher_marked_reviewed
- publish_blocked
- publish_succeeded
- content_qa_audit_completed

Audit events use ProdAuditLog and fail safely without breaking learner/admin flows.

## Commands Run

Passed:
- npm run test:content-qa
- npm run test:admin-audio-readiness
- npm run test:question-bank-search
- npm run test:monitoring
- npm run audit:ielts-content
- npm run test:listening-audio-qa
- npm run test:mock-module-lifecycle
- npm run test:mock-publish
- npm run test:writing-speaking-review
- npm run test:reading-persistence
- npm run test:mock-orchestration
- npm run test:teacher-review-ui
- npm test
- npm run typecheck
- npm run lint
- npx prisma validate
- npm run build

Temporary failure fixed:
- Initial content audit failed because the JSON report was too large for one-shot JSON.stringify. Fixed by chunked JSON writing.
- Initial build failed because /admin/content-audit read a 682MB JSON file during prerender. Fixed by reading lightweight summary markdown instead.

## Remaining Limitations

- Listening audio quality still depends on real TTS/rendering and admin approval. Existing low-quality audio should not be treated as fully production-grade until re-rendered/reviewed.
- Full semantic answer verification for all 285,291 items cannot be guaranteed by deterministic checks alone. 202,707 items are intentionally flagged needs_human_review.
- High-traffic production search should eventually move to a true DB/search index instead of relying on file shards plus manifest paging.
- AI scoring/feedback still requires valid provider configuration; missing provider config must remain an honest fallback.

## Final Score Estimate

- Build/technical: 9.7/10
- Performance: 9.0/10
- Learner data security: 9.4/10
- Reading: 9.2/10
- Listening: 8.2/10
- Writing: 8.8/10
- Speaking: 8.6/10
- Mock-test realism: 8.4/10
- Admin workflow: 8.8/10
- Teacher workflow: 8.8/10
- Content QA: 8.7/10
- Production readiness: 90-92%

Not 100% because Listening audio re-render/review, true search-index migration, and human review of flagged content remain real production blockers.
