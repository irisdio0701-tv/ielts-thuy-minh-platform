# 10,000-Question Publishing Batches

The platform publishes or blocks question-bank content in controlled 10,000-question batches.

This prevents large generated datasets from entering student-facing production without a clear gate.

## Command

```powershell
npm run publish:plan-batches
```

The output is written to:

```text
data/question-bank/question-publish-batch-plan.json
```

## Current policy

- Process one 10,000-question batch at a time.
- Keep blocked batches hidden from students.
- Do not delete existing audio assets.
- Listening batches require real audio before publishing.
- AI/rule-gated publication is not the same as full teacher verification.

## Current expected state

- Ready for controlled AI/rule-gated release: `2,703,000`.
- Blocked from student production: `897,000`.
- Block reason for the large blocked set: Listening audio is not yet rendered and verified.
- Existing generated audio preserved: `3,000`.
- Audio deleted: `0`.

## Admin page

Open:

```text
/admin/content-qa/question-publish-batches
```

The page shows:

- Batch size.
- Ready item count.
- Blocked item count.
- First ready batches.
- First blocked batches.
- Required publish gates.

## Recommended operating flow

1. Run Academic IELTS suitability audit.
2. Run answer-key QA.
3. Run audio asset QA.
4. Generate the 10,000-question batch plan.
5. Release only one ready batch at a time.
6. Keep Listening batches blocked until real audio exists.
7. Use teacher/admin review for high-stakes mock tests.
