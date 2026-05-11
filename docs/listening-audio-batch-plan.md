# Listening Audio Batch Plan

IELTS Trang Anh currently blocks virtual Listening questions that do not have real audio. This is intentional.

The batch planner creates a safe render queue for missing Listening audio without deleting any existing MP3 files.

## Command

```powershell
npm run audio:plan-listening-batches
```

Optional batch size:

```powershell
npm run audio:plan-listening-batches -- --batch-size=10000
```

The output is written to:

```text
data/question-bank/listening-audio-batch-plan.json
```

## What the plan contains

- Existing audio count.
- Blocked Listening count.
- Missing ID ranges.
- Batch ranges of up to `10,000` missing audio items.
- First ten recommended batches.
- Estimated transcript characters.
- Estimated audio minutes.
- Required publish gates.
- Safety rules.

## Current expected status

- Existing real audio: `3,000`.
- Blocked Listening audio still needed: `897,000`.
- Audio deleted by planner: `0`.

## Production rules

- Do not mark Listening content as published until real audio exists.
- Do not use fake, silent, or placeholder audio.
- Do not delete existing rendered audio.
- Render in controlled batches to avoid cost and rate-limit surprises.
- Verify audio metadata and answer keys before teacher/admin approval.

## Recommended render strategy

1. Plan production in `10,000`-item batches.
2. Render a small pilot of `25` to `100` items from a planned batch first.
3. Run automated audio QA.
4. Review sample audio manually in Admin.
5. Increase to full `10,000` batches only after quality and cost checks pass.
6. Keep unrendered Listening IDs blocked from students.

## Publish gate

Each Listening item must have:

- Transcript.
- Answer key.
- Real MP3/audio asset.
- Metadata: duration, size, MIME type, checksum.
- Automated QA pass.
- Teacher/admin approval for final production use.
