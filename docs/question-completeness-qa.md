# Question Completeness QA

This QA layer checks whether each concrete IELTS question has enough information to be answered and reviewed.

Run:

```powershell
npm run questions:verify-completeness
```

The report is written to:

```text
data/question-bank/question-completeness-qa-report.json
```

## What it checks

- Prompt clarity.
- Answer-key presence.
- Explanation length.
- Scoring rule presence.
- Reading passage/evidence.
- Listening transcript quality.
- Listening audio content-quality verification.
- Writing model-answer length.
- Writing IELTS rubric criteria.
- Speaking model-answer usefulness.
- Speaking IELTS rubric criteria.

## Production policy

Questions with missing core evidence are blocked from production-facing student practice.

Listening is especially strict: MP3 files created from generic templates are blocked until re-rendered with complete original IELTS-style scripts.
