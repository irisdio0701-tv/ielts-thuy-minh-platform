# IELTS audio download folder

The IELTS TRANG ANH platform exports local Listening audio to:

```text
D:\THANH BINH THAI\IELTS DOWNLOAD
```

Run:

```powershell
npm.cmd run audio:export-downloads
```

The export creates a timestamped folder with:

- `audio/all`: every currently available local Listening MP3.
- `audio/qa-verified`: audio that passed automated content-quality QA.
- `audio/needs-review`: audio preserved but blocked until re-rendered or reviewed.
- `ielts-audio-download-index.csv`: spreadsheet-friendly index.
- `ielts-audio-download-index.json`: machine-readable index.
- `listening-audio-manifest.json`: source audio metadata.
- `listening-audio-verification.json`: QA status.
- `TAO_CODE_TAI_IELTS_AUDIO_HANDOFF.md`: handoff for the new chat named `Tao code tai IELTS audio`.

Production rules:

- Do not delete existing audio.
- Do not publish `needs-review` audio to students.
- Continue rendering with OpenAI TTS, then run audio QA and export again.
- The admin page is `/admin/listening-audio/downloads`.
