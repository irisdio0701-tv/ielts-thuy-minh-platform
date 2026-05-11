# Listening Audio QA Verification

The concrete Listening preview bank now has a technical QA gate for generated audio.

## Current scope

- Concrete Listening questions: 3,000
- Rendered OpenAI TTS MP3 files: 3,000
- Manifest records: 3,000
- Automated QA verified audio: 3,000
- Automated QA issues: 0

The virtual 900,000 Listening question IDs remain blocked from production until each item has audio, transcript, answer key, and review evidence.

## Command

```powershell
npm.cmd run audio:verify-listening-assets
```

The command checks every manifest entry against the disk file and question bank.

## Checks performed

- Question record exists.
- Audio file exists.
- Audio file is not empty.
- Manifest file size matches disk file size.
- Manifest checksum matches the MP3 checksum.
- MIME type is `audio/mpeg`.
- Duration is within the accepted practice range.
- Bitrate is present and acceptable.
- Transcript has enough words for a useful Listening item.
- Transcript contains accepted answer evidence.
- Provider, TTS model, voice, and rendered timestamp exist.

## Output files

- `data/question-bank/listening-audio-verification.json`
- `reports/listening-audio-qa-report-*.json`

## Publishing rule

Automated QA verification confirms technical/audio-answer integrity only. It does not pretend to be human academic review.

Final production publishing still requires teacher/admin approval.

## Copy to archive drive

```powershell
npm.cmd run audio:render-openai-listening:copy
```

The copy command stores:

- all MP3 audio files
- `listening-audio-manifest.json`
- `listening-audio-verification.json`
- recent render reports
- recent QA reports

Destination pattern:

`D:\THANH BINH THAI\IELTS_TRANG_ANH_OPENAI_AUDIO\<timestamp>`
