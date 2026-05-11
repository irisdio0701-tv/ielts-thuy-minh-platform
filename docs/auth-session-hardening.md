# Authentication Session Hardening

This platform now issues a signed HTTP-only session cookie named `platform_signed_session`.
The older `platform_session` and `platform_role` cookies may still be written for compatibility, but server role checks and middleware protection trust the signed cookie first.

## Production requirements

Set a strong server-only secret before enabling production authentication:

```bash
AUTH_SECRET="replace-with-a-long-random-secret"
PLATFORM_SESSION_TTL_SECONDS=604800
AUTH_ALLOW_LEGACY_UNSIGNED_COOKIES=false
AUTH_ALLOW_DEVELOPMENT_LOGIN=false
```

Do not expose `AUTH_SECRET`, `SESSION_SECRET`, or `JWT_SECRET` to the browser.

## Route protection

- `/admin/*` requires `admin` or `super_admin`.
- `/teacher/*` requires `teacher`, `admin`, or `super_admin`.
- `/dashboard/*`, `/question-bank/practice/*`, and `/mock-test/*` require an authenticated signed session.
- API routes using `requireAnyRole()` now read the signed session cookie.

## Development login

The current form login is a local development bridge. It signs the session and stores the selected role, but it must be disabled in production unless intentionally allowed:

```bash
AUTH_ALLOW_DEVELOPMENT_LOGIN=false
```

## Verification checklist

1. Sign in as Student and confirm `/dashboard` or practice routes load.
2. Sign in as Teacher and confirm teacher pages load while admin pages redirect to access denied.
3. Sign in as Admin and confirm admin pages load.
4. Delete or modify `platform_signed_session` and confirm protected routes redirect to `/login`.
5. Confirm `/api/auth/session` returns only signed-session identity data.