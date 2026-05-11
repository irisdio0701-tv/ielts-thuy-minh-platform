# Production backup and restore checklist

This platform must never run production migrations, large imports, or audio-batch operations without a current database and file-storage backup.

## Required environment variables

- `BACKUP_PROVIDER`
- `BACKUP_DATABASE_URL`
- `BACKUP_STORAGE_BUCKET`
- `BACKUP_STORAGE_REGION`
- `BACKUP_STORAGE_ENDPOINT`
- `BACKUP_ACCESS_KEY_ID`
- `BACKUP_SECRET_ACCESS_KEY`
- `BACKUP_RETENTION_DAYS`
- `HEALTHCHECK_SECRET`
- `UPTIME_WEBHOOK_URL`
- `ALERT_EMAIL`

Do not expose backup credentials to the browser. Do not prefix backup secrets with `NEXT_PUBLIC_`.

## Local SQLite backup

```bash
npm run backup:db
npm run backup:verify
```

The local script copies the SQLite database into `backups/database/` and writes a checksum metadata file. This is for development and emergency local snapshots only.

## Production PostgreSQL backup

Use your database provider backup feature first. If `pg_dump` is part of the deployment environment, use a provider-approved command like:

```bash
pg_dump "$DATABASE_URL" --format=custom --file="backup-$(date +%Y%m%d-%H%M%S).dump"
```

Upload the dump to private backup storage. Never place database backups in a public CDN bucket.

## Restore procedure

1. Put the platform in maintenance mode.
2. Stop import, audio rendering, scoring, and publish jobs.
3. Restore the latest verified database backup using the provider dashboard or `pg_restore`.
4. Restore private object-storage files if needed.
5. Run `npx prisma migrate status`.
6. Run `npx prisma validate`.
7. Run `npm run build`.
8. Check `/api/health/db` and `/api/health/storage`.
9. Verify admin login, question bank, and publish gate pages.

## Pre-migration checklist

- Current backup exists.
- Backup checksum is verified.
- Storage bucket backup is current.
- `DATABASE_URL` is set in the production environment only.
- No real secrets are committed.
- `npx prisma migrate status` has been reviewed.
- Rollback/restore owner is assigned.

## Post-deployment verification

- `/api/health` returns the application readiness summary.
- `/api/health/db` returns `healthy`.
- `/api/health/storage` returns `configured` when production storage credentials are present.
- Admin dashboard loads.
- Student dashboard loads.
- Publish gate blocks incomplete Listening content.
- No payment/subscription workflow is required for this IELTS production-readiness phase.
