# IELTS AI Platform Master Handoff

Workspace: D:/IELTS AI PLATFORM

## Goal

IELTS Practice Platform with advanced scoring estimates, teacher review, study plan, content library, analytics, billing, production operations, QA, compliance, support, PWA readiness, and future AI Teacher readiness.

## Master commands

- npm.cmd install
- npm.cmd run prisma:generate
- npm.cmd run env:check
- npm.cmd run qa:smoke
- npm.cmd run build
- npm.cmd run dev -- -p 3001

## Stage order

5 Website Platform, 6 Database/Auth/Import, 7 Student Learning Flow, 8 Teacher Review, 9 Book CMS, 10 Analytics, 11 Billing, 12 Production, 13 QA, 14 Content QA, 15 MLOps, 16 Notifications/Support, 17 Mobile/PWA, 18 Launch/Growth Operations not provided, 19 Future AI Teacher Readiness.

## Production gates

Environment configured, database/storage connected, private file signed URLs enabled, backup/restore tested, monitoring active, QA smoke pass, UAT signed off, payment webhook verified if enabled, content compliance pass, no unsafe score wording.

## Future AI Teacher

Not built. Stage 19 stores readiness only and keeps AI_TEACHER_ENABLED disabled by default.
