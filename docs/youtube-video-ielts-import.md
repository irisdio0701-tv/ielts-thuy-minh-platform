# YouTube video IELTS import workflow

Source folders:

```text
D:\THANH BINH THAI\IELTS DOWNLOAD\youtube-video\PL2BXBTJJzrO8FmOLSdtDEeUb3u8Ewsajc
D:\THANH BINH THAI\IELTS DOWNLOAD\youtube-video\CompetitionCracker
D:\THANH BINH THAI\IELTS DOWNLOAD\youtube-video\PL5Pbznk6dmHDBkjw40zLuc4VdILMIVWpG
```

The importer groups duplicate video/audio formats by video ID or title, then
classifies each group into exactly one IELTS skill:

- Listening
- Reading
- Writing
- Speaking

Listening audio is only attached to groups classified as Listening. Reading,
Writing, and Speaking items never receive an audio attachment.

## Commands

Scan and classify:

```powershell
npm.cmd run import:youtube-video-ielts:scan
```

Import a small mixed batch:

```powershell
npm.cmd run import:youtube-video-ielts -- --limit=10
```

Import only Reading groups:

```powershell
npm.cmd run import:youtube-video-ielts -- --all --skill=reading
```

Import all groups:

```powershell
npm.cmd run import:youtube-video-ielts -- --all
```

## Output

Platform output:

```text
D:\IELTS AI PLATFORM\data\imports\youtube-video-ielts-pack
```

Mirror output:

```text
D:\THANH BINH THAI\IELTS DOWNLOAD\youtube-video-platform-import
```

Important files:

- `media-index.json` - scanned files, grouped video titles, skill classification, candidate transcript file.
- `transcripts/*.json` - OpenAI transcript or title/metadata-only source note.
- `question-sets/*.json` - generated IELTS-format questions by media group.
- `imported-question-bank.json` - content surfaced in the platform Question Bank.
- `import-report.json` - import status, failed items, counts by skill.

## Platform links

```text
/admin/content-qa/youtube-video-imports
/question-bank?q=YTV
/question-bank?skill=reading&q=YTV
/question-bank?skill=listening&q=YTV
/question-bank?skill=writing&q=YTV
/question-bank?skill=speaking&q=YTV
```

## AI behavior

- Uses `OPENAI_API_KEY` server-side only.
- Uses `OPENAI_DEFAULT_MODEL` for content generation, expected to be `gpt-5.5`.
- Uses `OPENAI_TRANSCRIBE_MODEL` when a safe audio candidate exists.
- If no safe transcription candidate exists, content is generated from title and
  downloaded file metadata, and the status clearly says it needs teacher review.
- No official IELTS/Cambridge source claim is made.

## Production review policy

Imported content is useful for practice expansion, but final publication should
include teacher/admin review for:

- IELTS relevance
- answer correctness
- passage/question evidence
- copyright safety
- formatting quality
- difficulty accuracy
