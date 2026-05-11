# IELTS TRANG ANH Production Readiness Notes

Payment, subscription, checkout, Stripe, PayPal, invoices, and billing are intentionally excluded from this implementation pass.

## Environments

- Development: local machine and local database.
- Staging: production-like deployment with staging database and staging storage.
- Production: live domain, production database, production object storage, monitoring, and backup.

## Required environment variables

- `DATABASE_URL`: relational database connection string.
- `AUTH_SECRET`: secret used for signed sessions or auth provider integration.
- `PUBLIC_APP_URL`: public application URL.
- `STORAGE_BUCKET`: object storage bucket for audio, recordings, images, and imports.
- `STORAGE_ACCESS_KEY_ID`: storage access key.
- `STORAGE_SECRET_ACCESS_KEY`: storage secret.
- `CDN_PUBLIC_URL`: CDN base URL for public assets.
- `AI_API_KEY`: AI provider key if AI scoring is enabled.
- `EMAIL_PROVIDER_API_KEY`: email provider key if invitations or resets are enabled.
- `MONITORING_DSN`: error monitoring endpoint if configured.

## Storage strategy

Large files must not be stored directly in the database. Store files in object storage and keep metadata in database tables.

- Listening audio: `audio/listening/`
- Speaking recordings: `audio/speaking-submissions/`
- Writing task images: `images/writing-tasks/`
- Import files: `imports/raw/`
- Error reports: `imports/reports/`

## Domain readiness

1. Deploy staging first.
2. Point a staging subdomain such as `staging.example.com` to the hosting provider.
3. Configure production domain only after build, migration, auth, storage, and health checks pass.
4. Add DNS records required by the host, usually `A`, `AAAA`, or `CNAME` records.
5. Configure SSL and enforce HTTPS.

## Monitoring and health checks

- Health endpoint: `/api/health`
- Track application errors, request failures, database connectivity, storage connectivity, and AI provider failures.
- Add alerting before opening production traffic.

## Backup

- Schedule automated database backups.
- Enable storage bucket versioning or scheduled object backup.
- Export question-bank metadata regularly.
- Add admin warning until backup status is configured.

## Security notes

- Admin routes must be protected by server-side role checks.
- Upload endpoints must validate file type and file size.
- Private submissions must never be exposed publicly.
- Secrets must remain server-side only.
- Rate limiting should be enabled at the hosting or middleware layer before production launch.

## Production commands

```bash
npm install
npm run prisma:generate
npm run prisma:migrate
npm run seed:dev
npm run audit:ui-language
npm run audit:platform-foundation
npm run typecheck
npm run build
npm run start
```
