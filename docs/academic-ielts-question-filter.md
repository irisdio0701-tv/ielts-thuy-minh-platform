# Academic IELTS Question Filter

The platform now has a stricter Academic IELTS-only screening layer.

## Command

```powershell
npm.cmd run audit:academic-ielts
```

## Output files

- `data/question-bank/academic-ielts-filter-report.json`
- `data/question-bank/academic-ielts-archive-ids.json`
- `data/question-bank/academic-ielts-production-policy.json`
- `reports/academic-ielts-filter-*.json`

## Publish after filtering

```powershell
npm.cmd run publish:question-bank
```

This creates:

- `data/question-bank/question-publish-manifest.json`
- `reports/question-publish-manifest-*.json`

The publish manifest hides archived Academic IELTS filter IDs and all Listening IDs that do not have verified audio. It does not delete audio.

## What is kept

- Academic IELTS Reading question types.
- IELTS Listening question types with answer keys and transcript/audio workflow.
- IELTS Speaking Part 1, Part 2, and Part 3.
- IELTS Academic Writing Task 1 chart/table/process/map prompts.
- IELTS Writing Task 2 essay prompts.

## What is archived from production visibility

- General Training-only letter prompts.
- PTE, TOEFL, TOEIC, or other non-IELTS markers.
- Informal/non-academic prompt patterns that do not belong in an Academic IELTS bank.
- Weak or impossible prompts.

## Audio rule

This filter never deletes Listening audio. If an item is archived, the ID is hidden from production visibility, but the audio file remains on disk/storage for manual review.

## Important note

The virtual 3,600,000-question generator already uses Academic IELTS templates for Reading, Listening, Academic Writing, Writing Task 2, and Speaking. The concrete 12,000 imported preview set may include General Training letters, so those IDs are archived by this filter.
