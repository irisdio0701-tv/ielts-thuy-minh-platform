# Final release verification

Generated: 2026-05-11T07:05:41.580Z

## Release semantics

- ok: true (local command success only)
- localChecksPassed: true
- productionMode: practice-only
- productionReady: true
- betaReady: true
- credentialBlocked: false
- storageBlocked: false
- monitoringBlocked: false
- humanReviewBlocked: false
- contentQaBlocked: false
- listeningAudioBlocked: false
- strictMockBlocked: false
- forcePublished: false
- humanReviewSkipped: false
- contentQaBypassed: false
- gitAvailable: false
- learnerReadyStrictMockCount: 0
- strictMockBlockedCount: 8
- previousNeedsHumanReviewCount: 462229
- remainingLearnerReadyNeedsHumanReviewCount: 0

## Blockers

- none

## Warnings

- Object storage is missing; Speaking binary upload is intentionally disabled and text fallback remains verified.
- Listening audio is not required for this launch mode; audio-pending mocks must remain hidden.
- 4813 raw critical content QA rows remain quarantined from learner-ready surfaces.
- Content QA raw bank still contains uncertain/rewrite/retire rows; automated QA converts them to auto-block/auto-retire unless deterministic evidence passes.
- External monitoring sink is not configured; internal audit/report monitoring is explicitly accepted for this launch mode.
- Git is not available in PATH. App runtime is unaffected, but dev/release diagnostics are incomplete.
- No learner-ready strict mocks exist; launch mode allows this only while staged mocks remain hidden.

## Report links

- doctor: reports/doctor/doctor.json
- productionConfig: reports/production-readiness/config-audit.json
- noLeak: reports/security/no-leak-audit.json
- contentQa: reports/ielts-content-qa/content-qa-uplift.json
- autoQa: reports/ielts-content-qa/auto-qa-results.json
- noHumanReviewFinal: reports/ielts-content-qa/no-human-review-final.md
- listening: reports/listening-production/listening-audit.json
- listeningAiAudioQa: reports/listening-production/ai-audio-qa-results.json
- storage: reports/storage-production/storage-audit.json
- monitoring: reports/monitoring/event-coverage.json
- performance: reports/performance/performance-smoke.json
- scorecard: reports/final-scorecard/scorecard.json
- evidenceMap: reports/final-scorecard/evidence-map.json
- e2e: reports/e2e/summary.md
- mockExportAdmin: reports/mock-generation/exports/admin/mock-test-001.json
- mockExportLearnerPreview: reports/mock-generation/exports/learner-preview/mock-test-001.json
- mockValidation: reports/mock-generation/mock-validate-all.json
- mockPromotion: reports/mock-generation/auto-promotion.json

## Production decision matrix

- PRODUCTION_MODE: practice-only
- LISTENING_AUDIO_REQUIRED: false
- SPEAKING_AUDIO_UPLOAD_REQUIRED: false
- EXTERNAL_MONITORING_REQUIRED: false
- ALLOW_NO_STRICT_MOCKS_PRODUCTION: true
- REQUIRE_HUMAN_REVIEW: false

## Commands

- PASS npm run doctor (3453 ms)
- PASS npm run audit:production-config (642 ms)
- PASS npm run audit:no-leak (618 ms)
- PASS npm run audit:ielts-content (704 ms)
- PASS npm run content-qa:auto (645 ms)
- PASS npm run content-qa:autofix (682 ms)
- PASS npm run content-qa:retire-blocked (737 ms)
- PASS npm run content-qa:uplift (10704 ms)
- PASS npm run content:qa:blockers (6284 ms)
- PASS npm run content:qa:auto-fix-safe (630 ms)
- PASS npm run reading:auto-normalize (836 ms)
- PASS npm run reading:plan:strict (202163 ms)
- PASS npm run listening:validate-existing-audio (915 ms)
- PASS npm run listening:render-pending (693 ms)
- PASS npm run listening:ai-audio-qa (643 ms)
- PASS npm run listening:auto-approve-safe (649 ms)
- PASS npm run audit:listening-production (791 ms)
- PASS npm run audit:writing-production (610 ms)
- PASS npm run audit:ai-feedback-production (659 ms)
- PASS npm run audit:storage-production (771 ms)
- PASS npm run audit:admin-workflow (662 ms)
- PASS npm run audit:teacher-workflow (601 ms)
- PASS npm run audit:monitoring (589 ms)
- PASS npm run audit:performance-smoke (601 ms)
- PASS npm run mock:validate:all (680 ms)
- PASS npm run mock:promote:auto (665 ms)
- PASS npm run mock:export -- --max --scope admin (111383 ms)
- PASS npm run mock:export -- --max --scope learner-preview (111226 ms)
- PASS npm run publish:all:beta -- --dry-run (579 ms)
- PASS npm run test:mock-export (225893 ms)
- PASS npm run test:content-ai-qa (680 ms)
- PASS npm run test:reading-auto-normalize (685 ms)
- PASS npm run test:listening-auto-audio-qa (646 ms)
- PASS npm run test:listening-audio-qa (861 ms)
- PASS npm run test:mock-module-lifecycle (983 ms)
- PASS npm run test:mock-publish (807 ms)
- PASS npm run test:writing-speaking-review (842 ms)
- PASS npm run test:speaking-storage (1067 ms)
- PASS npm run test:production-config (591 ms)
- PASS npm run test:teacher-review-ui (822 ms)
- PASS npm run test:admin-audio-readiness (814 ms)
- PASS npm run test:content-qa (592 ms)
- PASS npm run test:content-qa-report (1658 ms)
- PASS npm run test:content-audit-page (572 ms)
- PASS npm run test:question-bank-search (165328 ms)
- PASS npm run test:monitoring (789 ms)
- PASS npm test (178168 ms)
- PASS npm run typecheck (12863 ms)
- PASS npm run lint (3127 ms)
- PASS npx prisma validate (1151 ms)
- PASS npm run build (384783 ms)
- PASS npm run test:e2e (40504 ms)
- PASS npm run qa:scorecard (747 ms)

## Notes

- Secrets are never printed by release verification.
- ok/localChecksPassed only means local commands passed; productionReady remains false when credentials or human content QA are blocking.
- Report links are written to final-release-report.json for scorecard evidence tracing.
