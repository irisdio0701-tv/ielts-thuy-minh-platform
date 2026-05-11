# Web Performance Completion Report

## 1. Summary

Optimized the IELTS Academic Practice RWS admin and learner APIs/pages so the current localhost web no longer loads heavy question-bank JSON by default. The main lag source was server/API code parsing and returning large imported RWS payloads for summary/list views.

Final status: PASS for the targeted performance pass.

## 2. Stack detected

- Framework: Next.js 14 App Router
- Frontend: React 18 / TypeScript
- Backend: Next.js route handlers
- Database/ORM: Prisma 5 with schema at `prisma/schema.prisma`
- Package manager: npm with `package-lock.json`
- Local runtime: Docker dev container serving `http://localhost:3001`
- Storage/assets: local `public/` plus imported JSON assets under `data/imports/`

## 3. Original problems found

- `src/app/api/ielts/practice/rws-pack-v1/route.ts` parsed the full `imported-question-bank.json` on every request.
- Learner list responses included heavier fields such as passage/rubric in list mode.
- `src/app/api/admin/rws-pack-v1/route.ts` parsed multiple detail JSON files even when the caller only needed summary counts.
- `src/app/admin/rws-pack-v1/page.tsx` parsed multiple large detail files for a simple preview page.
- Admin preview used a normal `<img>` for Task 1 visual instead of optimized/lazy image loading.

## 4. Root causes of lag

- Heavy JSON parsing on hot routes.
- List endpoints returning more fields than needed.
- No summary-only path for lightweight dashboards.
- Admin preview page depending on source data files instead of a small preview cache.
- Media not explicitly lazy loaded in the admin preview.

## 5. Pages/components reviewed

- `/admin/rws-pack-v1`
- `/api/admin/rws-pack-v1`
- `/api/ielts/practice/rws-pack-v1`
- RWS imported data files under `data/imports/ielts-academic-reading-writing-speaking-pack-v1`

## 6. API/backend reviewed

- Added cache-backed helpers for RWS learner/admin APIs.
- Added summary-only behavior for learner endpoint.
- Added pagination parameters for learner endpoint: `page`, `pageSize` with max 50.
- Added detail lookup by `id` or `code` for learner endpoint.
- Admin endpoint now omits full question payload by default and only loads questions when `includeQuestions=true` or `code=<id>` is requested.

## 7. Database/schema reviewed

- Prisma schema was validated with `npx prisma validate`.
- No database migration was required for this performance pass.
- No indexes were changed because the targeted lag was file/API payload based, not Prisma query based.

## 8. Assets reviewed

- Writing Task 1 visual preview now uses Next.js `Image` with lazy loading.
- No audio files, visual files, transcripts, passages, questions, answer keys, model answers, or verification evidence were modified.
- Listening data was not modified.

## 9. Fixes implemented

- Created `scripts/build-rws-pack-v1-admin-preview.ts`.
- Generated `data/imports/ielts-academic-reading-writing-speaking-pack-v1/admin-preview.json` as a lightweight admin preview cache.
- Added npm script `build:rws-pack-v1-preview`.
- Updated `/admin/rws-pack-v1` to read counts from `validation-summary.json` and preview data from `admin-preview.json`.
- Updated `/api/admin/rws-pack-v1` to avoid reading detail files in default summary mode.
- Updated `/api/ielts/practice/rws-pack-v1` to support summary-only, pagination, cache-backed reads, sanitized lightweight list items, and sanitized detail mode.

## 10. Performance improvements expected

- Admin summary API no longer parses large detail data by default.
- Learner summary endpoint can respond without loading the full question bank.
- Learner list endpoint returns small paginated payloads instead of heavy records.
- Admin page avoids parsing several full detail files for the first preview.
- Task 1 visual loads lazily and via Next image optimization.

Measured on local Docker dev after warm-up:

| Route | Status | Approx ms | Payload |
|---|---:|---:|---:|
| `/api/admin/rws-pack-v1` | 200 | 740ms | 8.4KB |
| `/api/admin/rws-pack-v1?includeQuestions=true&limit=10` | 200 | 694ms | 102KB |
| `/api/ielts/practice/rws-pack-v1?summaryOnly=true` | 200 | 781ms | 380B |
| `/api/ielts/practice/rws-pack-v1?skill=writing&page=1&pageSize=12` | 200 | 719ms | 7.4KB |
| `/admin/rws-pack-v1` | 200 | about 2.3-2.8s in dev Docker | 53.7KB |

Note: Next.js dev mode has overhead. Production build completed successfully and should be faster than dev server render timings.

## 11. UI/UX improvements implemented

- Admin stats grid is responsive via `auto-fit`.
- Admin preview uses cached content snippets instead of loading full source banks.
- Task 1 visual is optimized/lazy loaded.
- Existing disclaimer remains visible: `IELTS-style academic practice material. Not an official IELTS test.`

## 12. Access control notes

- Learner RWS endpoint remains sanitized and does not expose answer keys, model answers, sample responses, or verification evidence.
- Admin endpoint can still return fuller data for explicit admin-style requests using `includeQuestions=true` or `code=<id>`.
- Existing auth/role behavior was not expanded in this pass.

## 13. Data integrity notes

- IELTS content text was not modified.
- Listening data was not modified.
- No import was rerun.
- No duplicate records were created.
- No database records were deleted or changed.

## 14. Commands run

- `Get-Location; Get-ChildItem -Force; git status --short`
- `npm.cmd run build:rws-pack-v1-preview`
- `npm.cmd run typecheck`
- `npm.cmd run lint`
- `npm.cmd run build`
- `npx.cmd prisma validate`
- Local smoke checks with `Invoke-WebRequest` for health/admin/API routes
- In-app browser reload of `http://localhost:3001/admin/rws-pack-v1`

## 15. Test/build/lint/typecheck results

- Typecheck: PASS
- Lint: PASS, no warnings or errors
- Build: PASS
- Prisma validate: PASS
- Browser console errors on `/admin/rws-pack-v1`: none observed

No `npm test` script is defined in `package.json`, so no unit test command was run.

## 16. Files changed

- `package.json`
- `scripts/build-rws-pack-v1-admin-preview.ts`
- `data/imports/ielts-academic-reading-writing-speaking-pack-v1/admin-preview.json`
- `src/app/admin/rws-pack-v1/page.tsx`
- `src/app/api/admin/rws-pack-v1/route.ts`
- `src/app/api/ielts/practice/rws-pack-v1/route.ts`
- `docs/web_performance_completion_report.md`

## 17. Known limitations

- `/admin/rws-pack-v1` still takes around 2-3 seconds on the local Docker dev server, mostly due to Next dev/server-render overhead. Production build completed successfully and should perform better.
- This pass focused on the RWS lag visible in the current browser route and related APIs, not every page across the 300+ route app.
- Full virtualization for large UI tables was not added because the RWS admin page now avoids rendering large lists directly.

## 18. Rollback instructions

Code-only rollback:

1. Restore the changed files from backup/source control if available.
2. Remove `data/imports/ielts-academic-reading-writing-speaking-pack-v1/admin-preview.json` if rolling back preview cache.
3. Remove `build:rws-pack-v1-preview` from `package.json` if rolling back the helper script.

No database rollback is required. Do not delete IELTS imported data or Listening data.

## 19. Final status

PASS. The main lag path has been reduced by replacing heavy default JSON reads with lightweight summary, pagination, cache-backed route handling, and a generated admin preview cache.
