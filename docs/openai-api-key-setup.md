# OpenAI API Key Setup

This platform uses OpenAI only from server-side code. The real key must never be placed in React components, browser JavaScript, public environment variables, screenshots, or source control.

## 1. Local setup

Create or update `.env` in the project root:

```env
OPENAI_API_KEY=<your-openai-api-key>
OPENAI_DEFAULT_MODEL=gpt-5.5
OPENAI_SCORING_MODEL=gpt-5.5
OPENAI_TTS_MODEL=gpt-4o-mini-tts
OPENAI_TTS_VOICE=marin
OPENAI_TRANSCRIBE_MODEL=gpt-4o-transcribe
OPENAI_MODE=production
AI_FEATURES_ENABLED=true
AI_TEACHER_ENABLED=true
AI_SCORING_ENABLED=true
AI_TTS_ENABLED=true
AI_TRANSCRIPTION_ENABLED=true
AI_RATE_LIMIT_PER_USER_PER_DAY=50
AI_RATE_LIMIT_PER_IP_PER_HOUR=20
AI_MAX_INPUT_CHARS=24000
AI_MAX_AUDIO_MB=25
```

Do not add `NEXT_PUBLIC_*` OpenAI key. Any variable prefixed with `NEXT_PUBLIC_` can be bundled into browser code.

## 2. Production hosting setup

Add the same variables in your hosting provider's secure environment variable dashboard. Examples include Vercel Project Settings, Render Environment, Railway Variables, Docker secrets, or your server process manager.

Required production variable:

```env
OPENAI_API_KEY=
```

If `OPENAI_API_KEY` is missing, the server returns:

```text
OPENAI_API_KEY is missing. Add it to your production environment variables.
```

## 3. Why the key must stay server-side

The OpenAI API key can spend money and access production AI services. If it is exposed in the browser, any visitor can extract it from devtools or bundled JavaScript. This project reads it only through `process.env.OPENAI_API_KEY` in server-only modules under `src/lib/ai`.

## 4. Test AI Teacher

Login first, then send a POST request:

```bash
curl -X POST http://localhost:3001/api/ai/tutor/chat \
  -H "Content-Type: application/json" \
  -d '{"studentMessage":"Explain how to improve IELTS Reading True False Not Given accuracy.","skillType":"reading","targetExam":"IELTS","language":"en"}'
```

Expected result: JSON with `answer`, `keyPoints`, `mistakes`, `nextSteps`, `recommendedPractice`, and `confidence`.

## 5. Test Writing scoring

```bash
curl -X POST http://localhost:3001/api/ai/scoring/writing \
  -H "Content-Type: application/json" \
  -d '{"taskType":"IELTS Task 2","prompt":"Some people believe online learning is more effective than classroom learning. Discuss both views and give your opinion.","responseText":"Write a real student essay here...","targetExam":"IELTS"}'
```

Expected result: structured JSON with overall score, criterion scores, sentence corrections, high-impact fixes, and confidence.

## 6. Test Speaking transcription and scoring

First transcribe uploaded audio as base64:

```bash
curl -X POST http://localhost:3001/api/ai/audio/transcribe \
  -H "Content-Type: application/json" \
  -d '{"filename":"answer.webm","mimeType":"audio/webm","audioBase64":"BASE64_AUDIO_HERE"}'
```

Then score the transcript:

```bash
curl -X POST http://localhost:3001/api/ai/scoring/speaking \
  -H "Content-Type: application/json" \
  -d '{"questionText":"Describe a time you learned something difficult.","transcript":"Student transcript here.","durationSeconds":95,"targetExam":"IELTS"}'
```

## 7. Test TTS Listening audio

Teacher/admin only:

```bash
curl -X POST http://localhost:3001/api/ai/audio/tts \
  -H "Content-Type: application/json" \
  -d '{"text":"Good morning. This is an IELTS listening practice announcement about changes to the library opening hours.","voice":"marin"}'
```

Expected result: JSON containing `audioBase64` and metadata. Production storage/CDN upload can consume this buffer in the Listening audio pipeline.

## 8. Test provider configuration

Admin only:

```bash
curl -X POST http://localhost:3001/api/ai/test \
  -H "Content-Type: application/json" \
  -d '{"prompt":"Return JSON with status ok and a short message."}'
```

## 9. Disable AI safely

Set all feature flags to false, then redeploy or restart the server:

```env
AI_FEATURES_ENABLED=false
AI_TEACHER_ENABLED=false
AI_SCORING_ENABLED=false
AI_TTS_ENABLED=false
AI_TRANSCRIPTION_ENABLED=false
```

When disabled, routes return structured configuration errors instead of falling back to mock AI.

## 10. Security checklist

- `OPENAI_API_KEY` exists only in `.env` or production secret manager.
- No public-prefixed OpenAI key exists.
- API routes require authentication and role checks.
- Provider test route is admin-only.
- Input size and audio size are limited.
- AI usage logs store metadata only, not secrets.
- Do not log raw API keys, tokens, passwords, or private student audio content.


