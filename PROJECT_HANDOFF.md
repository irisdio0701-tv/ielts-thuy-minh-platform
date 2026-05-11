# IELTS AI Platform - Project Handoff

## Storage location

Main project folder:

D:\IELTS AI PLATFORM

Backup storage folder:

D:\IELTS AI PLATFORM STORAGE\backups

## Local app

IELTS app is running on:

http://localhost:3001

Port 3000 is occupied by another app, so IELTS uses port 3001.

## Important rules from source files

- Do not build AI Teacher yet.
- Never call scores official IELTS scores.
- Use Estimated IELTS-style Band / Estimated IELTS-style score.
- Import is not publish.
- Student pages only show publication_status = published.
- Draft/generated content must go through admin/teacher review before publish.
- Do not import massive virtual datasets all at once.

## Current completed state

- Next.js App Router + TypeScript scaffold created.
- Prisma schema created and adjusted for local SQLite by storing JSON payloads as String fields.
- Prisma Client generation passed.
- Production build passed.
- Student pages created: dashboard, onboarding, placement, question bank, practice, mock test, writing correction, speaking examiner, review center, study plan, practice queue, book library, vocabulary.
- Admin pages created: dashboard, content review, skill content queues, students, submissions, scoring, reports, settings.
- Demo published content exists for Reading, Listening, Writing, Speaking, and Vocabulary.
- Vocab module has 10 game definitions.

## Demo content status

Published demo content:

- 3 Reading questions with correctAnswer, acceptableAnswers, explanation, evidence.
- 3 Listening questions with correctAnswer, acceptableAnswers, explanation, transcript, timestamp.
- 2 Writing prompts with rubric and explanation.
- 2 Speaking topic sets with Part 1, Part 2, Part 3, rubric.
- 4 Vocabulary entries with English definition, Vietnamese meaning, example sentence, collocations, synonyms/antonyms where available.

Intentional draft item:

- READ_Q_DRAFT_0002 is intentionally incomplete and hidden from students to prove the publish gate catches missing answer/explanation fields.

## Useful commands

Install dependencies:

npm.cmd install

Generate Prisma Client:

npm.cmd run prisma:generate

Validate demo content:

npm.cmd run validate:content

Build:

npm.cmd run build

Run local IELTS app on port 3001:

npm.cmd run dev -- -p 3001

## Main files

- package.json
- README.md
- .env.example
- prisma/schema.prisma
- src/modules/shared/sampleData.ts
- src/modules/shared/contentLifecycle.ts
- src/modules/vocab/vocabGames.ts
- src/modules/reading/*
- src/modules/listening/listeningEngine.ts
- src/modules/writing/writingScoringEngine.ts
- src/modules/speaking/speakingScoringEngine.ts
- src/app/*
- scripts/*

## Stage 8 added - Teacher Review + Score Calibration

Added from: C:\Users\Admin\Downloads\ielts_stage8_teacher_review_score_calibration_pack_v1.zip

Implemented visible routes:

- /teacher
- /teacher/review-queue
- /teacher/review/writing/[submissionId]
- /teacher/review/speaking/[recordingId]
- /admin/calibration
- /review-center/teacher-feedback

Implemented APIs:

- GET /api/teacher/review-tasks
- GET /api/admin/calibration/summary
- GET /api/student/reviews

Implemented modules:

- src/modules/stage8/calibrationEngine.ts
- src/modules/stage8/reviewData.ts
- src/components/TeacherReviewTable.tsx

Prisma schema additions include teacher review tasks, writing/speaking teacher reviews, calibration records, criterion differences, engine versions, quality flags, comments, release logs, and calibration exports.

## Stage 9 added - Book/Tips Library + Content CMS

Added from: C:\Users\Admin\Downloads\ielts_stage9_book_tips_cms_pack_v1.zip

Implemented visible routes:

- /book-library
- /book-library/books
- /book-library/books/[bookId]
- /book-library/chapters/[chapterId]
- /book-library/lessons/[lessonId]
- /book-library/recommended
- /book-library/bookmarks
- /book-library/progress
- /admin/books
- /admin/books/new
- /admin/books/[bookId]/edit
- /admin/book-review
- /admin/content-links

Implemented APIs:

- GET /api/student/book-library
- GET /api/student/book-library/books
- GET /api/student/book-library/recommended
- GET/POST /api/admin/books

Implemented modules:

- src/modules/stage9/bookData.ts
- src/modules/stage9/lessonRecommendation.ts
- src/components/BookCards.tsx

Seeded demo content:

- 4 published Q3 IELTS books
- 4 published chapters
- 4 published lessons linked to weakness tags and practice reasons
- Recommendation engine that ranks lessons by weakness tags, target band, recent mistakes, study plan skills, and completion state

Latest successful checks:

- npm.cmd run prisma:generate passed
- npm.cmd run build passed with 56 routes

## Stage 10 analytics, reports, and insight pack - completed 20260506_204651

Integrated from C:\Users\Admin\Downloads\ielts_stage10_analytics_reports_insight_pack_v1.zip.

Validation completed:
- 
pm.cmd run prisma:generate passed.
- 
pm.cmd run build passed.
- Local IELTS dev server is available at http://localhost:3001/analytics and returned HTTP 200.

What was added:
- Student analytics pages: /analytics, /analytics/skills, /analytics/weaknesses, /analytics/reading, /analytics/listening, /analytics/writing, /analytics/speaking, /analytics/vocabulary, /analytics/reports.
- Teacher analytics pages: /teacher/analytics, /teacher/analytics/students, /teacher/analytics/reviews, /teacher/analytics/progress, /teacher/analytics/at-risk-students.
- Admin analytics pages: /admin/analytics, /admin/analytics/content, /admin/analytics/students, /admin/analytics/scoring, /admin/analytics/teachers, /admin/analytics/reports.
- Stage 10 API demo routes for student, teacher, admin, analytics events, content quality, snapshots, recalculation, and report export.
- Stage 10 modules for analytics config, analytics algorithms, fixture analytics data, insight cards, and dashboard panels.
- Prisma schema additions for analytics events, daily metrics, skill metrics, weakness metrics, question analytics, content quality flags, snapshots, insights, exports, teacher snapshots, and admin snapshots.

Important boundary:
- This stage intentionally does not build AI Teacher, payment, or official IELTS score claims. Scores shown are internal learning estimates only.

## Stage 11 payment, subscription, entitlement, and credit pack - completed 20260506_210502

Integrated from C:\Users\Admin\Downloads\ielts_stage11_payment_subscription_credit_pack_v1.zip.

Validation completed:
- 
pm.cmd run prisma:generate passed.
- 
pm.cmd run build passed.
- Local IELTS dev server returned HTTP 200 for /pricing and /billing on http://localhost:3001.

What was added:
- Student/public pages: /pricing, /billing, /billing/credits, /billing/success, /billing/cancel.
- Admin pages: /admin/billing, /admin/billing/students/[studentId], /admin/billing/subscriptions, /admin/billing/credits, /admin/billing/coupons, /admin/billing/webhooks.
- Billing modules: plan/credit config, entitlement checks, quota checks, credit ledger, credit reservation, coupon validation, and Stripe-compatible hosted provider abstraction.
- Billing APIs: plans, credit packs, subscription checkout, credit pack checkout, checkout success/cancel, customer portal, student billing summary/subscription/entitlements/credits/ledger/transactions/invoices, server-side entitlement checks, credit reserve/spend/release, provider webhook, admin billing, coupons, and webhook retry routes.
- Prisma schema additions for billing customers, products, prices, subscription plans, student subscriptions, entitlement definitions, student entitlements, credit accounts, credit ledger entries, reservations, transactions, webhook events, coupons, redemptions, and admin billing actions.
- .env.example billing placeholders for hosted provider integration.
- Student/admin navigation links for pricing, billing, credits, and admin billing controls.

Important security boundaries:
- No raw card details are stored.
- Hosted checkout/customer portal is used through a provider abstraction.
- Webhook route verifies signatures when a real webhook secret is configured and treats events idempotently.
- Paid access is checked server-side with entitlements, quota, or credit balance.
- Every credit grant/spend/reserve/release/revoke path writes a ledger entry object.
- AI Teacher was not built in this stage.
- Student-facing scoring language remains Estimated IELTS-style Band.

## Stages 12, 13, 14, 15, 16, 17, 19, and 20 operations/orchestration pass - completed 20260506_213705

Integrated from:
- C:\Users\Admin\Downloads\ielts_stage12_production_deployment_devops_pack_v1.zip
- C:\Users\Admin\Downloads\ielts_stage13_qa_testing_uat_pack_v1.zip
- C:\Users\Admin\Downloads\ielts_stage14_content_quality_compliance_pack_v1.zip
- C:\Users\Admin\Downloads\ielts_stage15_ai_ml_training_data_mloops_pack_v1.zip
- C:\Users\Admin\Downloads\ielts_stage16_notifications_support_crm_pack_v1.zip
- C:\Users\Admin\Downloads\ielts_stage17_mobile_pwa_accessibility_performance_pack_v1.zip
- C:\Users\Admin\Downloads\ielts_stage19_ai_teacher_readiness_future_pack_v1.zip
- C:\Users\Admin\Downloads\ielts_stage20_master_orchestration_handoff_pack_v1.zip

Note: Stage 18 pack was not provided in this upload batch, so Stage 18 remains marked as planned/not provided in the orchestration dashboard.

Validation completed:
- 
pm.cmd run prisma:generate passed.
- 
pm.cmd run qa:smoke passed.
- 
pm.cmd run build passed.
- Local IELTS dev server returned HTTP 200 for /api/health and /admin/orchestration on http://localhost:3001.
- 
pm.cmd run env:check works and correctly reports production secrets/placeholders that must be configured before real production.

What was added:
- Stage 12 production readiness: env validation, health endpoints, admin system/devops/security/launch pages, security headers, feature flags, backup/rollback/checklist data.
- Stage 13 QA/UAT: QA suite registry, QA smoke script, bug triage severity rules, UAT docs, admin QA pages and APIs.
- Stage 14 content QA/compliance: editorial QA dimensions, content review queue, compliance labels, answer key audit, explanation quality, content reports, admin pages and APIs.
- Stage 15 MLOps readiness: dataset registry, label separation, anonymised export scaffold, engine version/evaluation registry, admin MLOps pages and APIs.
- Stage 16 notifications/support/CRM: notification center, support ticket scaffold, email template registry, CRM timeline, student/admin pages and APIs.
- Stage 17 mobile/PWA/accessibility/performance: PWA manifest, icon, service worker, offline page, mobile bottom navigation, focus states, performance metrics API.
- Stage 19 future AI Teacher readiness: feature flag disabled, internal student context API scaffold, knowledge readiness, future prompt templates, guardrails, admin readiness page. No chat/tutor UI was built.
- Stage 20 master orchestration: dependency map, acceptance matrix, risk register, milestones, master handoff page, MASTER_HANDOFF.md.
- Prisma schema additions for production ops, QA, content QA, compliance audit, MLOps, notifications, support, CRM, PWA metrics, accessibility audit, AI Teacher readiness, and orchestration records.

Important boundaries:
- AI Teacher chat/tutor was not built.
- Stage 19 is readiness only and AI_TEACHER_ENABLED stays disabled.
- Student-facing score wording remains Estimated IELTS-style Band.
- Private files are designed for signed URLs; real storage secrets must be configured before production.
- Stage 12 env check still requires real production secrets and monitoring config before launch.

## Advanced Expansion Stages 21-50 scaffold - completed 20260506_215241

Integrated from C:\Users\Admin\Downloads\ielts_advanced_expansion_stages_21_to_50_pack_v1.zip.

Validation completed:
- 
pm.cmd run prisma:generate passed.
- 
pm.cmd run advanced:check passed and confirmed all 30 stages exist.
- 
pm.cmd run qa:smoke passed.
- 
pm.cmd run build passed.
- Local IELTS dev server returned HTTP 200 for /admin/advanced.
- Stage 40 enable-check returned llowed: false, keeping Controlled AI Teacher Beta disabled by default.

What was added:
- Advanced roadmap data/component layer for stages 21-50.
- Admin dashboard: /admin/advanced and /admin/advanced/stages.
- Stage 21 architecture cleanup surface: /admin/advanced/architecture.
- Academy/business operations: /admin/academy, /admin/courses, /booking, /classes, /assignments.
- Advanced learning labs: /mock-test/advanced, /writing-studio, /speaking-lab, /reading-lab, /listening-lab, /grammar-academy, /vocabulary/knowledge-graph.
- Evidence/engagement: /portfolio, /certificates, /certificates/verify/[certificateId], /community, /quests.
- AI future gates: /admin/advanced/ai-beta, /admin/advanced/examiner-simulation.
- Enterprise/privacy/integration surfaces: /admin/integrity, /admin/bi, /privacy/consent, /admin/integrations, /admin/native-mobile, /admin/marketplace, /admin/partners, /admin/localisation, /admin/enterprise.
- Advanced APIs: stage matrix, stage enable-check, academy summary, assignments, booking, learning labs, portfolio, consent, integrations, enterprise summary, AI beta status.
- Advanced Prisma schema additions for stages, feature flags, academy/branches/courses/cohorts, bookings, classes, homework, labs, portfolio, certificates, community, gamification, integrity flags, privacy consent, integrations, localisation, and enterprise policies.
- New command: 
pm.cmd run advanced:check.
- docs/ADVANCED_EXPANSION_21_TO_50_HANDOFF.md.
- .env.example advanced expansion feature flags.

Important boundaries:
- Stage 40 Controlled AI Teacher Beta was not built and remains disabled by default.
- Stage 41 AI Examiner Simulation remains feature-flagged/non-official readiness only.
- No page should call scores official IELTS; all score language remains Estimated IELTS-style Band.
- Community, marketplace, partner portal, BI, psychometrics, adaptive V2, and live classes stay gated until provider/data/permission/QA requirements are satisfied.

## Stages 51-220 IELTS TRANG ANH UI/UX, scoring/audio, and audit pass - completed 20260506

Integrated from:
- C:\Users\Admin\Downloads\ielts_minh_anh_uiux_stages_51_to_100_pack_v1.zip
- C:\Users\Admin\Downloads\ielts_minh_anh_scoring_audio_stages_101_to_200_ALL_pack_v1.zip
- C:\Users\Admin\Downloads\ielts_minh_anh_advanced_scoring_stages_101_to_150_pack_v1.zip
- C:\Users\Admin\Downloads\ielts_minh_anh_audio_rendering_answer_key_stages_151_to_200_pack_v1.zip
- C:\Users\Admin\Downloads\ielts_minh_anh_question_answer_audit_stages_201_to_220_pack_v1.zip

What was added:
- Global brand renamed to IELTS TRANG ANH in app shell, metadata, manifest, icon, and env example.
- Ocean-blue/sunlight visual system applied globally.
- Stage 51-100 UI/UX dashboards and design governance.
- Stage 101-200 advanced scoring/audio governance dashboards, schemas, demo scoring records, and demo audio answer-key records.
- Stage 201-220 question/answer audit dashboards, audit schemas, answer-key confidence samples, and final publish-gate certification surface.
- APIs for stage matrices, scoring/audio schemas, audit issues, confidence, publish gate, and demo audit run.
- Prisma models for Trang Anh design QA, scoring result audits, audio answer keys/timestamps, audio QA, question audit runs/issues, word-level audit results, answer-key confidence, and publish-gate certifications.
- New command: npm.cmd run minh-anh:check.

Important boundaries:
- This is a governance/readiness and visible product scaffold pass for stages 51-220.
- It does not claim real production AI scoring or audio synthesis is live.
- Scores remain Estimated IELTS-style Band.
- Import is not publish; critical audit issues block student visibility.

## Mega 500-stage completion plan 221-720 - completed 20260506

Integrated from C:\Users\Admin\Downloads\ielts_minh_anh_mega_500_stage_completion_plan_pack_v1.zip.

What was added:
- Structured roadmap for Stage 221 to Stage 720.
- 500 stages across 25 domains, with 20 stages per domain.
- Admin roadmap pages, domain pages, stage detail pages, priority map, acceptance gates, and stop-condition surface.
- API endpoints for summary, domains, stages, stage detail, domain detail, acceptance, stop conditions, and next recommended domain.
- Prisma placeholders for roadmap domains/stages/runs/gates/acceptance logs.
- New command: npm.cmd run mega500:check.

Important boundary:
- This is the master completion plan/orchestration layer. It does not claim all 500 stages have been fully implemented.
- The pack explicitly requires domain-by-domain execution, starting with Stage 221-240 Product Strategy & Platform Architecture.
- Safe score wording, privacy, RBAC, audit logs, and publish gates remain mandatory.


## Remaining 280 stage progress audit 441-720 - completed 20260506

Integrated from C:\Users\Admin\Downloads\ielts_minh_anh_remaining_280_stage_progress_audit_pack_v1.zip.

What was added:
- Strict audit report for Stage 441 to Stage 720.
- Required output files: reports/remaining_280_stage_audit_report.md, reports/remaining_280_stage_audit_report.json, trackers/stage_441_to_720_progress_tracker_UPDATED.csv.
- Admin audit dashboard, full report page, tracker page, and stage detail pages.
- API endpoints for summary, report, stages, and single-stage audit records.
- Prisma placeholders for audit runs, audit records, and evidence records.
- New command: npm.cmd run remaining280:audit-check.

Important boundary:
- This is an audit pass, not an implementation pass.
- No stage in 441-720 is marked passed yet because the pack requires strict evidence, RBAC/permissions, tests or QA checklist, safe wording, and review where relevant.
- Existing overlapping features are marked partial or needs_review, not passed.


## 1000 detailed Codex prompts library - completed 20260506

Integrated from C:\Users\Admin\Downloads\ielts_minh_anh_1000_detailed_codex_prompts_900k_words_v1.zip.

What was added:
- Compact index for 1000 detailed Codex prompts.
- Prompt analysis summary: 1,636,778 words, 13 domains, 4 modes.
- Admin prompt library pages and APIs.
- Full prompt text remains stored in D drive source pack and can be fetched by prompt number API.
- New command: npm.cmd run codex-prompts:check.

Important boundary:
- This pass does not run the 1000 prompts. It indexes and stores them so future work can execute prompts one by one or in small batches.

## Official IELTS TRANG ANH design reference - completed 20260506

- Applied the user-approved ocean-blue IELTS TRANG ANH visual direction as the platform-wide design system.
- Updated `src/components/AppShell.tsx` so every page sits inside the premium Student / Teacher / Admin sidebar, ocean banner, global search, status badges, and commitment footer.
- Rebuilt `src/app/globals.css` around ocean-blue primary color, soft yellow accents, large rounded white/cream glass cards, soft shadows, and subtle 3D academic illustration motifs.
- Stored the reference screenshot at `public/design-reference/ielts-trang-anh-ocean-dashboard-reference.png` and `docs/design-reference/ielts-trang-anh-ocean-dashboard-reference.png`.
- Added `docs/IELTS_MINH_ANH_OFFICIAL_DESIGN_REFERENCE.md` so future stages do not drift back to plain HTML/default browser styling.

