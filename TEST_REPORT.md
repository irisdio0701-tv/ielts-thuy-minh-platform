# TEST_REPORT.md

Updated: 2026-05-09T13:17:14

Passed:
- 
pm run test:content-gates
- 
pm run test:auto-qa
- 
pm run typecheck
- 
pm run lint
- 
px prisma validate
- 
pm run build

Build note:
- 
ext.config.mjs now sets staticPageGenerationTimeout: 180 because the larger content bank caused the default 60-second static generation timeout to trip.

Endpoint checks:
- GET /api/health: healthy
- GET /api/admin/listening-pack-v1: 75 tests, 300 sections, 3000 questions, 300 audio files
- HEAD /imported/ielts-academic-listening-pack-v1/audio/ALT-0001_section_1.mp3: audio/mpeg, 900354 bytes
