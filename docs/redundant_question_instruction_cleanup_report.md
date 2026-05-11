# Redundant Question Instruction Cleanup Report

Generated at: 2026-05-09T06:37:28.617Z

## Purpose

Removed repeated group-level instructions from individual question text where those instructions are already shown at the section/task/group level or preserved in blueprint/rubric metadata.

## Safety

- Answer keys were not changed.
- Model answers were not changed.
- Passages/transcripts/audio paths were not changed.
- Evidence/blueprint/rubric fields were not changed.
- Backups were created before writing changed bank files.

## Summary

- Files scanned: 7
- Files changed: 1
- Questions scanned: 12191
- Questions cleaned: 7
- Backup folder: `D:\IELTS AI PLATFORM\backups\redundant-instruction-cleanup-2026-05-09T06-37-28-154Z`

## Scanned by skill

```json
{
  "reading": 6612,
  "speaking": 1182,
  "writing": 1077,
  "listening": 3320
}
```

## Cleaned by skill

```json
{
  "listening": 7
}
```

## Cleaned by pack

```json
{
  "youtube-video-ielts-pack": 7
}
```

## Examples

```json
[
  {
    "id": "LISTENING_YTV_000211_02",
    "skill": "listening",
    "before": "Draft audio plan: Complete the registration form. The workshop will be held in Room ____.",
    "after": "The workshop will be held in Room ____."
  },
  {
    "id": "LISTENING_YTV_000211_03",
    "skill": "listening",
    "before": "Draft audio plan: Complete the registration form. The participant must bring a ____.",
    "after": "The participant must bring a ____."
  },
  {
    "id": "LISTENING_YTV_000211_04",
    "skill": "listening",
    "before": "Draft audio plan: Why does the woman choose the morning workshop?\nA. It is cheaper than the afternoon session.\nB. It gives more time for outdoor practice.\nC. It is taught by a well-known photographer.",
    "after": "Why does the woman choose the morning workshop?\nA. It is cheaper than the afternoon session.\nB. It gives more time for outdoor practice.\nC. It is taught by a well-known photographer."
  },
  {
    "id": "LISTENING_YTV_000211_05",
    "skill": "listening",
    "before": "Draft audio plan: Complete the schedule table. 10:15 a.m. activity: short talk on ____.",
    "after": "10:15 a.m. activity: short talk on ____."
  },
  {
    "id": "LISTENING_YTV_000211_06",
    "skill": "listening",
    "before": "Draft audio plan: Complete the schedule table. 12:30 p.m. location for lunch: the ____ garden.",
    "after": "12:30 p.m. location for lunch: the ____ garden."
  },
  {
    "id": "LISTENING_YTV_000211_07",
    "skill": "listening",
    "before": "Draft audio plan: Match the speaker’s comment about the beginner group. Options: A. They should arrive early. B. They need to share equipment. C. They will work indoors first. Beginner group: ____",
    "after": "Match the speaker’s comment about the beginner group. Options: A. They should arrive early. B. They need to share equipment. C. They will work indoors first. Beginner group: ____"
  },
  {
    "id": "LISTENING_YTV_000211_08",
    "skill": "listening",
    "before": "Draft audio plan: What discount is offered to students?",
    "after": "What discount is offered to students?"
  }
]
```
