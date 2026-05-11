# TheIELTSListeningTest import workflow

Source folder:

```text
D:\THANH BINH THAI\IELTS DOWNLOAD\youtube-audio\TheIELTSListeningTest
```

This importer is designed for user-supplied audio downloaded into `THANH BINH THAI`.
It does not create fake transcripts. It transcribes audio with the server-side
OpenAI key, creates IELTS-format practice content, and stores the output in both
the platform and the `THANH BINH THAI` handoff folder.

## Skill separation policy

- `Listening` titles are imported as Listening practice and expose an audio player.
- `Reading` titles become Reading strategy/practice items without attached audio.
- `Writing` titles become Writing prompts/model-answer review items without attached audio.
- `Speaking` titles become Speaking Part 1/2/3 practice without attached audio.
- Vocabulary/general titles are classified as Reading/Vocabulary strategy unless a stronger skill keyword is found.

This prevents audio from being attached to Writing, Speaking, or Reading by mistake.

## Commands

Scan and classify all files:

```powershell
npm.cmd run import:the-ielts-listening-test:scan
```

Import a small batch:

```powershell
npm.cmd run import:the-ielts-listening-test -- --limit=10
```

Import all Listening-classified files up to the OpenAI direct upload size limit:

```powershell
npm.cmd run import:the-ielts-listening-test:listening
```

Import every classified skill:

```powershell
npm.cmd run import:the-ielts-listening-test -- --all --max-audio-mb=25
```

Retry failed or regenerated items:

```powershell
npm.cmd run import:the-ielts-listening-test -- --limit=10 --force
```

## Output locations

Platform output:

```text
D:\IELTS AI PLATFORM\data\imports\the-ielts-listening-test
```

Mirror output in `THANH BINH THAI`:

```text
D:\THANH BINH THAI\IELTS DOWNLOAD\TheIELTSListeningTest-platform-import
```

Important files:

- `media-index.json` - all scanned audio, title classification, checksum, duration, and safe media IDs.
- `transcripts/*.json` - OpenAI speech-to-text transcripts.
- `question-sets/*.json` - IELTS-format question sets generated from transcripts.
- `imported-question-bank.json` - platform-visible imported question bank.
- `import-report.json` - processed, skipped, failed, and by-skill summary.

## Platform routes

Admin import report:

```text
/admin/listening-audio/the-ielts-listening-test
```

Question Bank imported content:

```text
/question-bank?q=TILT
```

Imported skill filters:

```text
/question-bank?skill=listening&q=TILT
/question-bank?skill=reading&q=TILT
/question-bank?skill=writing&q=TILT
/question-bank?skill=speaking&q=TILT
```

## Production safety

- `OPENAI_API_KEY` must be stored in `.env` or production environment variables.
- The key is never exposed to browser code.
- The importer stops if `OPENAI_API_KEY` is missing.
- Audio files larger than the configured direct upload limit are skipped and reported.
- No audio is deleted.
- No fake transcript is generated.
- Source audio is served through a whitelisted platform route only for Listening-classified items.

## Large audio limitation

The default `--max-audio-mb=25` avoids direct transcription failures on very large
files. Large files are reported as skipped until chunking is added or the file is
compressed externally. Existing audio files remain untouched.
