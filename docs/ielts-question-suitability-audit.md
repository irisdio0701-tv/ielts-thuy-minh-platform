# IELTS Question Suitability Audit

This audit keeps the question bank IELTS-focused without deleting Listening audio.

## Command

```powershell
npm.cmd run audit:ielts-suitability
```

Optional GPT sample review:

```powershell
npm.cmd run audit:ielts-suitability -- --ai-sample=8
```

The GPT review is intentionally sampled. The 3,600,000-question universe is generated from deterministic IELTS templates, so the fast audit checks the concrete 12,000-question preview set and applies the same suitability policy to the virtual universe. It does not spend API calls on every generated ID.

## Outputs

- `data/question-bank/ielts-suitability-audit.json`
- `data/question-bank/ielts-suitability-blocklist.json`
- `data/question-bank/ielts-production-visible-policy.json`
- `reports/ielts-suitability-audit-*.json`

## What the audit checks

- Skill is Reading, Listening, Writing, or Speaking.
- Question type is accepted for IELTS.
- Prompt is not empty or too weak.
- Topic and subtopic metadata exist.
- Reading questions have an original passage.
- Listening questions have transcript evidence and answer keys.
- Writing tasks map to IELTS Academic Task 1, General Training Task 1, or Task 2.
- Speaking questions map to Part 1, Part 2, or Part 3.
- Rubrics reference IELTS criteria.
- Content does not claim to be copied from official Cambridge, IELTS.org, British Council, or IDP sources.
- Content does not contain PTE, TOEFL, TOEIC, or non-IELTS markers.

## Important production rule

Passing this audit means “IELTS-suitable for review.” It does not mean production approved.

Production publishing still requires:

1. Valid answer key.
2. Teacher/admin review.
3. Content QA approval.
4. For Listening, verified audio and transcript.

## Audio safety

This audit never deletes audio. If a Listening item is quarantined, the ID is hidden from production visibility, but existing audio files remain available for manual review or reassignment.

## If GPT is unavailable

If `OPENAI_API_KEY` is not available in the shell, the audit still completes using deterministic QA rules and records that GPT sample review was skipped.
