# Media storage architecture

IELTS THUY MINH uses a provider-agnostic media storage layer for private learner audio. This keeps Speaking upload, teacher playback, future AI transcription, future pronunciation feedback, and Listening TTS assets on one migration-friendly path.

## Design goals

- Keep local development safe without requiring object storage.
- Preserve Speaking text fallback when storage is missing.
- Keep buckets private by default.
- Use signed upload URLs for browser-to-storage upload.
- Use signed read URLs for teacher playback and learner review.
- Avoid exposing access keys, secret keys, transcripts, answer keys, or private learner content.
- Make provider migration possible without rewriting Speaking or Listening flows.

## Providers

The first production adapter is S3-compatible storage:

- Cloudflare R2
- AWS S3
- MinIO
- Other S3-compatible providers

The app reads the generic `STORAGE_*` variables and common `S3_*`/`R2_*` aliases. No secret values are printed by audits.

## Speaking upload flow

1. Learner submits text fallback or creates a Speaking submission.
2. `POST /api/speaking/audio/init-upload` verifies authentication, ownership, MIME type, file size, and storage configuration.
3. The server creates a private `ProdFileAsset` row with `uploadStatus = pending`.
4. The server returns a short-lived signed PUT URL.
5. The browser uploads directly to object storage.
6. `POST /api/speaking/audio/finalize-upload` verifies ownership and, when possible, verifies the object exists.
7. The app marks the asset `uploaded` and links the Speaking submission to `media-asset:<assetId>`.

Object keys use this pattern:

```text
speaking/raw/{userId}/{submissionId}/{timestamp}-{random}.{ext}
```

## Playback flow

`GET /api/speaking/submissions/[submissionId]/audio-url` requires authentication. Learners can access only their own audio. Teachers, admins, and super admins can access authorized submissions for review. The route returns a signed GET URL, not a public bucket URL.

## Fallback mode

If storage is missing, binary upload remains blocked with a safe warning:

```text
Audio upload is not configured yet. You can continue with text response fallback.
```

Speaking text submission and teacher review continue to work.

## Future AI hooks

After upload, the platform records pipeline-ready statuses. Transcription and AI feedback are not fabricated. If no queue/transcription provider exists, the hook records `queue_not_configured` and leaves transcript status as `none`.

## Listening reuse

The same storage adapter can later store generated Listening TTS audio. Generated audio must still default to `needs_review`, and learner-ready Listening requires approved audio plus an audio URL.

## Retention recommendation

- Demo/free attempts: delete after 30 to 90 days.
- Enrolled students: keep 12 to 24 months.
- Teacher-reviewed submissions: keep according to the business policy.
- Deleted users: delete or anonymize associated media.

## Migration plan

Store provider, bucket, and object key separately from app-facing references. To migrate from R2 to S3 or MinIO, copy objects to the new provider, update the storage env, then rewrite only provider/bucket metadata if needed. App pages continue to request signed URLs through the storage abstraction.
