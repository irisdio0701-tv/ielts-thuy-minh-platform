# Production Platform Upgrade Report

## Summary

Completed a high-impact production hardening pass focused on learner honesty, answer-leakage prevention, safer APIs, and more useful IELTS skill practice pages. This pass intentionally did not rewrite the entire platform or modify IELTS content text/audio/assets.

Final status: PASS for this hardening slice.

## What changed

### Learner

- Reworked homepage copy to remove noisy/fake marketing framing and show truthful validated-import counts.
- Added clear integrity/disclaimer language on the homepage.
- Upgraded skill practice pages for Reading, Listening, Writing, and Speaking to show learner-safe practice cards from the verified question bank when available.
- Removed pre-submit answer/explanation details from question bank cards.
- Removed internal audit score and answer-key verification from learner practice sidebar.
- Added clearer “review unlocks after submission” messaging.
- Added constructed-response safeguards: Writing/Speaking submissions that are too short now disable feedback submission instead of pretending reliable feedback is possible.
- Listening transcript can now unlock only after objective answer submission.

### Admin

- Added server-side role guard to `/api/admin/rws-pack-v1` so it requires `admin` or `super_admin` even if middleware is bypassed.
- Existing admin RWS performance optimization remains intact.

### Teacher

- No large schema-level teacher workflow changes in this slice. Existing teacher routes remain protected by middleware.
- Learner-facing changes preserve room for teacher/manual review when AI feedback is unavailable.

### API/server

- `/api/practice/score-objective` now requires an authenticated role before returning objective scoring details.
- `/api/student/question-bank` now enforces a max `take=50` and sanitizes payload fields that should not be learner-visible pre-submit.
- `/api/ielts/practice/rws-pack-v1` learner detail no longer returns `rubric` in pre-submit detail payload.
- Added regression test coverage for RWS learner leakage and server guard source checks.

### Database/schema

- No schema migration was required.
- Prisma schema validated successfully.

### AI/audio

- No fake AI/audio result was added.
- Listening audio remains honestly flagged as needing review/re-render where appropriate.
- Speaking/Writing feedback remains configured as practice feedback, not official IELTS scoring.

### Tests

- Added `scripts/test-learner-data-guards.ts`.
- Added npm script `test:learner-data-guards`.

## Security and data-leakage checks performed

- Verified RWS learner list response does not expose forbidden pre-submit keys.
- Verified RWS learner detail response does not expose forbidden pre-submit keys.
- Verified question bank cards do not render `item.answer` before submission.
- Verified practice sidebar does not render answer-key verification or internal audit score before submission.
- Verified objective scoring route has authenticated role guard.
- Verified admin RWS route has admin/super_admin guard.
- Smoke checked `/api/admin/rws-pack-v1` returns `401` without auth.

## Performance improvements made

- Preserved the earlier RWS summary/pagination optimizations.
- Homepage now reads lightweight validation summary counts rather than displaying inflated virtual numbers.
- Skill pages show a limited first page of learner-safe practice cards instead of unbounded lists.
- Student question-bank API now caps list size.

## Commands run

- `npm.cmd run test:learner-data-guards` - PASS
- `npm.cmd run typecheck` - PASS
- `npm.cmd run lint` - PASS
- `npx.cmd prisma validate` - PASS
- `npm.cmd run build` - PASS after clearing stale `.next` build cache
- Local smoke checks:
  - `/` returned `200`
  - `/api/health` returned `200`
  - `/api/ielts/practice/rws-pack-v1?summaryOnly=true` returned `200`
  - `/api/ielts/practice/rws-pack-v1?skill=reading&page=1&pageSize=12` returned `200`
  - `/api/admin/rws-pack-v1` returned `401` without auth as expected

## Files changed

### Learner

- `src/app/page.tsx`
- `src/components/SkillPracticePage.tsx`
- `src/app/question-bank/page.tsx`
- `src/app/question-bank/practice/[id]/page.tsx`
- `src/app/question-bank/practice/[id]/PracticeSubmissionPanel.tsx`
- `src/modules/shared/uiText.ts`

### API/server

- `src/app/api/practice/score-objective/route.ts`
- `src/app/api/student/question-bank/route.ts`
- `src/app/api/admin/rws-pack-v1/route.ts`
- `src/app/api/ielts/practice/rws-pack-v1/route.ts`
- `src/modules/ielts/packStats.ts`

### Tests

- `scripts/test-learner-data-guards.ts`
- `package.json`

### Reports

- `docs/production_platform_upgrade_report.md`

## Remaining limitations

- Full IELTS mock-test engine is still not complete enough to call the whole platform 10/10. Existing mock-test page correctly blocks/empties when no published persisted mock tests exist.
- Listening audio still needs re-render/review with a better natural TTS voice.
- Teacher workflow was not deeply expanded in this slice; it remains protected but still needs richer review UX.
- Some broader admin pages remain scaffold-like. This pass prioritized learner safety and public honesty.
- Browser plugin navigation smoke timed out once on local app navigation, but HTTP route smoke, typecheck, lint, Prisma validate, and production build passed.

## Manual QA checklist

### Reading

- Open `/practice/reading`.
- Confirm visible cards show question/passage context but no answer/explanation before submit.
- Start an item, answer, submit, and confirm answer review unlocks only after submit.

### Listening

- Open `/practice/listening`.
- Confirm audio status is honest.
- Confirm transcript is not visible before submit.
- Submit answers and confirm transcript/review appears only after submit where audio/script exists.

### Writing

- Open `/practice/writing`.
- Confirm model answer is not shown before submit.
- Try a too-short response and confirm submit is blocked with a clear warning.
- Submit a valid-length response with AI configured or confirm honest fallback when AI is unavailable.

### Speaking

- Open `/practice/speaking`.
- Confirm Part 1/2/3 style prompts are shown.
- Test recorder where browser permits microphone access.
- Confirm sample/model response is not shown before submit.

### Full mock test

- Open `/mock-test`.
- Confirm incomplete/unpublished mock tests are not shown as learner-ready.
- Admin should publish only validated full tests.

### Admin publish flow

- Open `/admin/rws-pack-v1` as admin.
- Confirm unauthenticated API access to `/api/admin/rws-pack-v1` is blocked.
- Confirm admin can still inspect RWS content when authenticated.

### Teacher review flow

- Open teacher review routes as teacher/admin.
- Confirm student role cannot access teacher/admin data.
- Use teacher/manual review for Writing/Speaking where AI is unavailable or uncertain.

## Rollback instructions

This was code-only plus one test/report addition. To rollback, restore the listed files from your previous backup/source snapshot. No database rollback is required. Do not delete imported IELTS data or Listening data.
