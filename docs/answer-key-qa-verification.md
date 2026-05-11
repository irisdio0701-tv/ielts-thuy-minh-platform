# Answer Key QA and Publishing Verification

This document describes how IELTS Trang Anh verifies answer keys before they are visible to students.

## Current verification policy

The platform separates generated answer keys from production-ready answer keys.

- Generated keys are treated as draft or AI/rule-gated content.
- Objective Reading and Listening answers are checked with deterministic validation rules.
- Academic IELTS suitability is checked before publishing.
- General Training-only or non-academic items are blocked from Academic IELTS publication.
- Listening items are blocked unless real audio, transcript, and answer key are connected.
- Existing audio files must never be deleted during question filtering.

## Verification statuses

Answer keys may appear in these states:

- `auto_generated`: created by the platform and not yet approved for production.
- `needs_review`: requires teacher/admin attention.
- `published`: passed the current AI/rule QA gate and is visible where allowed.
- `rejected`: blocked because it failed validation or suitability rules.

Teacher or admin verification can still upgrade a key beyond AI/rule-gated status.

## Automated QA checks

The verification script checks the concrete question bank for:

- Missing answer keys.
- Blank answers.
- Invalid objective answer format.
- Multiple-choice answers that do not exist in the options.
- Fill-in-the-blank answer counts that do not match blank counts.
- Missing explanations.
- Items blocked by the Academic IELTS filter.
- Listening items blocked because verified audio is missing.

Run:

```powershell
npm run answer-keys:verify
```

The report is written to:

```text
data/question-bank/answer-key-qa-report.json
```

## Publishing gate

A question can be published only when the relevant gate passes.

Reading:

- Must be Academic IELTS suitable.
- Must have a valid answer key.
- Must have an explanation.
- Must not be archived as non-academic.

Listening:

- Must be Academic IELTS suitable.
- Must have a valid answer key.
- Must have a transcript.
- Must have real generated/uploaded audio.
- Audio must pass automated asset verification.

Writing and Speaking:

- Must be Academic IELTS suitable.
- Must have valid prompt/rubric metadata.
- Must not be archived as General Training-only content when filtering for Academic IELTS.

## Current expected platform state

The current platform state is intentionally strict:

- `2,703,000` virtual questions are AI/rule-gate published.
- `897,000` virtual Listening questions are blocked because they do not yet have real audio.
- `11,307` concrete questions are automated-QA verified.
- `693` concrete questions are blocked because they are not Academic IELTS core items.
- `3,000` Listening audio assets are verified and preserved.
- `0` audio assets are deleted by filtering or publishing scripts.

## Admin review flow

Admins and teachers should use the answer-key and content QA pages to:

- Review generated answer keys.
- Compare generated and final answers.
- Check explanations.
- Reject weak or unsuitable items.
- Verify teacher-reviewed answers.
- Approve only items that match the IELTS format and linked content.

## Important production note

AI/rule-gated publishing is not the same as full human academic review.

The platform is designed to make the distinction visible:

- AI/rule-gated items can be used for controlled practice workflows.
- Teacher-verified items should be preferred for high-stakes mock tests.
- Listening content without real audio must remain blocked.

## Related commands

```powershell
npm run audit:academic-ielts
npm run publish:question-bank
npm run answer-keys:verify
npm run audio:verify-listening-assets
npm run audit:platform-foundation
```

## Production checklist

- Confirm `answer-key-qa-report.json` exists.
- Confirm `question-publish-manifest.json` exists.
- Confirm blocked Listening count is expected when audio is missing.
- Confirm verified audio count remains unchanged after filtering.
- Confirm no audio files were deleted.
- Confirm admin answer-key dashboard reflects current QA numbers.
- Confirm students cannot see blocked or unverified Listening content.
