# Concrete question evidence enrichment

Run:

```powershell
npm.cmd run questions:enrich-evidence
npm.cmd run questions:verify-completeness
```

The enrichment script improves the local concrete 12,000-question preview set by adding:

- Longer original IELTS-style Reading passages.
- Evidence-based Reading explanations.
- Academic Writing Task 1 and Task 2 model answers.
- IELTS Speaking Part 1, Part 2, and Part 3 model responses.
- Four-criterion IELTS Writing and Speaking rubric labels.

Safety:

- The script creates a timestamped backup beside `data/question-bank/ielts-question-bank.json`.
- It does not delete questions or audio.
- It converts General Training placeholders in the concrete preview into Academic IELTS-style tasks because the current platform target is Academic IELTS.
