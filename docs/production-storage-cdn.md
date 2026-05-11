# Production Storage and CDN

This platform now has a provider-agnostic storage layer for IELTS/PTE audio, images, imports, exports, and student recordings.

## Required environment variables

```env
STORAGE_PROVIDER=s3_compatible
STORAGE_ENDPOINT=
STORAGE_REGION=
STORAGE_BUCKET=
STORAGE_ACCESS_KEY_ID=
STORAGE_SECRET_ACCESS_KEY=
STORAGE_PUBLIC_BASE_URL=
CDN_BASE_URL=
SIGNED_URL_EXPIRES_SECONDS=900
MAX_AUDIO_UPLOAD_MB=100
MAX_IMAGE_UPLOAD_MB=20
MAX_IMPORT_UPLOAD_MB=50
```

Do not expose `STORAGE_ACCESS_KEY_ID` or `STORAGE_SECRET_ACCESS_KEY` to the browser.

## Supported providers

The storage adapter supports S3-compatible providers:

- AWS S3
- Cloudflare R2
- Supabase Storage through its S3-compatible endpoint
- DigitalOcean Spaces
- Other S3-compatible object storage

Use `STORAGE_PROVIDER=local_demo` only for local development. It is blocked in production.

## Object key organization

```text
listening/audio/{questionId}/v{version}/{filename}.mp3
student-recordings/{userId}/{attemptId}/{filename}
questions/images/{questionId}/{filename}
imports/{date}/{filename}
exports/{date}/{filename}
```

## CDN behavior

If `CDN_BASE_URL` is configured, generated public URLs use the CDN domain.

If `CDN_BASE_URL` is empty but `STORAGE_PUBLIC_BASE_URL` exists, the platform uses the storage public base URL.

Published immutable audio should use:

```text
public, max-age=31536000, immutable
```

## Signed URLs

Signed upload and download URLs are generated server-side only.

Default expiry is controlled by:

```env
SIGNED_URL_EXPIRES_SECONDS=900
```

Student recordings should remain private and be served through signed download URLs.

## Local verification

```powershell
npm run storage:check
```

The check does not print secrets. In production, it fails if object storage is not configured.

## Production checklist

- Configure S3/R2/Supabase-compatible bucket.
- Keep bucket private unless the CDN uses controlled public access.
- Add storage credentials only to server environment variables.
- Configure `CDN_BASE_URL` for public Listening audio.
- Verify signed upload URL generation on a teacher/admin-only route.
- Verify signed download URL generation for private student recordings.
- Store only file metadata in the database, not large binary audio.
- Rotate storage credentials if a key is suspected to be exposed.
