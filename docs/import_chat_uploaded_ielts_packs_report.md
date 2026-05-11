# Chat-uploaded IELTS pack import report

Generated: 2026-05-09T13:59:19.787Z
Mode: COMMIT
Source root: C:\Users\Admin\OneDrive\Documents\New project
Platform root: D:\IELTS AI PLATFORM
Target source pack: chat_uploaded_ielts_rws_20260509

## Summary

- Validation: PASS
- Total imported items: 273100
- Reading: 168000
- Writing: 9100
- Speaking: 96000
- Listening: skipped intentionally; this task only imports Reading, Writing, and Speaking chat-uploaded packs.

## Source counts

```json
{
  "readingSources": [
    {
      "source": "data/ielts/reading",
      "tests": 900,
      "sections": 3600,
      "questions": 36000
    },
    {
      "source": "ielts_academic_reading_band75_80_12000_4section_pack_v1.zip",
      "tests": 300,
      "sections": 1200,
      "questions": 12000,
      "missing": false
    },
    {
      "source": "ielts_academic_reading_band9_3000_4section_pack_v1.zip",
      "tests": 3000,
      "sections": 12000,
      "questions": 120000,
      "missing": false
    }
  ],
  "writingTask1": {
    "source": "ielts_task1_5600_rendered",
    "count": 5600,
    "missing": false
  },
  "writingTask2": {
    "source": "ielts_academic_writing_task2_3500_band9_prompts.jsonl",
    "count": 3500,
    "missing": false
  },
  "speaking": {
    "source": "academic_ielts_speaking_8000_question_bank.jsonl",
    "sets": 8000,
    "importedQuestions": 96000,
    "missing": false
  }
}
```

## Validation errors

- None

## Files written

- D:\IELTS AI PLATFORM\data\imports\chat-uploaded-ielts-rws-20260509\imported-question-bank.json
- D:\IELTS AI PLATFORM\data\imports\chat-uploaded-ielts-rws-20260509\validation-summary.json
- D:\IELTS AI PLATFORM\data\imports\chat-uploaded-ielts-rws-20260509\source-manifest.json
- D:\IELTS AI PLATFORM\public\imported\chat-uploaded-ielts-rws-20260509

## Rollback

Delete only these paths to rollback this import:

```powershell
Remove-Item -LiteralPath 'D:\IELTS AI PLATFORM\data\imports\chat-uploaded-ielts-rws-20260509' -Recurse -Force
Remove-Item -LiteralPath 'D:\IELTS AI PLATFORM\public\imported\chat-uploaded-ielts-rws-20260509' -Recurse -Force
```

Do not delete other IELTS imports, Listening audio, or existing platform data.