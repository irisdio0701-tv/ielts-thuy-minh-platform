# QA_REPORT.md

Updated: 2026-05-09T13:17:14

## Latest QA result

PASS with notes.

Validated IELTS Academic Listening Pack v1:
- 75 / 75 tests present
- 300 / 300 sections present
- 3,000 / 3,000 questions present
- Section distribution: 750 each for sections 1, 2, 3, 4
- 300 / 300 MP3 files present and copied to public static storage
- 300 / 300 transcripts present
- 3,000 / 3,000 answer keys present
- 3,000 / 3,000 verification evidence items present
- Required disclaimer preserved

Smoke checks:
- /api/health: healthy
- /api/admin/listening-pack-v1: returns expected counts
- first audio HEAD: audio/mpeg, 900354 bytes

Known limitations:
- Audio is synthetic TTS from the pack, not official IELTS audio and not human-recorded.
- Production deployment should move public MP3s to object storage/CDN.
