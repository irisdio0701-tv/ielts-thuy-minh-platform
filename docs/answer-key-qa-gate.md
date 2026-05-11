# Answer Key QA Gate

The platform now has an automated answer-key QA gate for IELTS content.

## Command

```powershell
npm.cmd run answer-keys:verify
```

## Output files

- `data/question-bank/answer-key-qa-report.json`
- `reports/answer-key-qa-report-*.json`

## What it checks

- Correct answer/model answer exists.
- Accepted answers exist.
- Multiple-choice and classification answers use valid option letters.
- Completion answers are not suspiciously long.
- Explanation is long enough to support student feedback.
- Reading questions have passage evidence.
- Listening questions have transcript evidence.
- Completion/short-answer evidence appears in passage or transcript when applicable.
- Academic IELTS archive IDs are blocked from production visibility.

## Current expected result

The concrete preview bank has:

- `11,307` answer keys verified by automated QA.
- `693` answer keys needing review because those questions are archived by the Academic IELTS-only filter.

The virtual question universe has:

- `2,703,000` AI/rule-gate published answer keys.
- `897,000` blocked Listening answer keys because the matching virtual audio has not been rendered yet.

## Important honesty rule

Automated QA and AI/rule publish gate are not the same as manual teacher verification. The platform tracks both:

- `AI/rule published`: student-visible after automated IELTS, academic, answer-key, and media gates.
- `Teacher verified`: manually reviewed by a teacher/admin.

## Audio safety

This gate never deletes audio files.
