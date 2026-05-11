# Advanced Expansion Stages 21-50 Handoff

This pack expands the IELTS platform into a serious SaaS, academy, and enterprise roadmap.

## Implementation in this pass

The project now has a controlled advanced expansion scaffold:

- Admin roadmap: /admin/advanced
- Stage matrix: /admin/advanced/stages
- Academy: /admin/academy, /admin/courses, /booking, /classes, /assignments
- Learning labs: /mock-test/advanced, /writing-studio, /speaking-lab, /reading-lab, /listening-lab, /grammar-academy, /vocabulary/knowledge-graph
- Evidence and engagement: /portfolio, /certificates, /community, /quests
- Privacy and enterprise: /privacy/consent, /admin/integrations, /admin/native-mobile, /admin/marketplace, /admin/partners, /admin/localisation, /admin/enterprise
- Future AI gates: /admin/advanced/ai-beta and /admin/advanced/examiner-simulation

## Non-negotiable rules

- Do not call scores official IELTS.
- Use Estimated IELTS-style Band.
- Do not expose private student data.
- Do not auto-publish generated content.
- Stage 40 Controlled AI Teacher Beta stays disabled by default.
- Stage 41 AI Examiner Simulation stays feature-flagged and non-official.

## Commands

- npm.cmd run advanced:check
- npm.cmd run qa:smoke
- npm.cmd run build
- npm.cmd run deploy:check
