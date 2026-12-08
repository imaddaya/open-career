# Local account frontend/backend connection

This is a development-only arrangement on the owner's laptop. The frontend chat owns its implementation and tests; this integration chat owns the backend stack, schema and live test data. No new account API fields/routes or public deployment are included.

## Connection contract

| Item | Value |
| --- | --- |
| Browser origin | `http://127.0.0.1:3100` (use this exact host and port) |
| Browser requests | Relative `/api/v1/...` paths, cookies enabled, no shared caching |
| Next.js server forwarding target | `http://backend:8000`, available only on the Docker API network |
| API network | `open-career-auth-integration_frontend-api`, created/owned by integration Compose |
| Optional backend diagnostic URL | `http://127.0.0.1:8100/api/health/ready/` |
| Backend Compose project | `open-career-auth-integration` |
| Database | `open_career_auth_integration` in `open-career-auth-integration_postgres-data` |
| Session cookie | `open_career_integration_session` |
| CSRF cookie | `open_career_integration_csrf`; obtain the token through the API response |

The browser never calls `backend:8000` directly. Next.js must forward `/api/v1/:path*` to the same path on the fixed backend target, preserving request cookies, the Origin header, X-CSRFToken, JSON bodies, response status, no-store headers and each Set-Cookie header. Do not cache account responses, rewrite Origin to bypass a check, strip cookies, forward client-controlled arbitrary URLs, or expose an open proxy. Review the selected Next.js version's rewrite behavior and verify it live before reporting the combined flow passed.

The frontend chat may implement an opt-in environment-driven rewrite and `frontend/compose.integration.yaml`. Its frontend service joins this external API network and its own network; it must not join the private database network. Use `OPEN_CAREER_API_ORIGIN=http://backend:8000` as a server-only configuration value for this optional mode. Keep default UI/mock checks runnable without the integration network, and do not expose this target as a browser URL. Configure the supported Next.js development-origin option narrowly if required by the selected release; no wildcard origins.

`config.integration_settings` trusts only the browser origin above for CSRF requests that arrive with backend Host `backend:8000`. A valid cookie/token pair is still mandatory, including for anonymous mutations. No CORS package, wildcard host/origin, forwarded-host trust, or CSRF exemption is added. Use the [account API v1 contract](../api/accounts.md) for token rotation, 400/403/204 handling and returned fields. `localhost:3100` is a different origin and is deliberately not supported in this integration mode.

Cookies are host-scoped, not port-scoped, so this stack uses separate cookie names to avoid overwriting the original development stack's cookies. They remain host-only; session cookies stay HttpOnly and SameSite=Lax. Local HTTP is for development; these are not deployment settings.

## Starting the backend: integration chat only

Run from the integration checkout. Use fresh credentials in ignored `.env.auth-integration`; `.env.auth-integration.example` contains blank placeholders. Do not copy `.env` from the original stack or copy private config into a frontend handoff/worktree.

PowerShell command prefix:

```powershell
$integrationCompose = @(
  'compose', '--env-file', '.env.auth-integration',
  '-p', 'open-career-auth-integration',
  '-f', 'infra/compose.yaml', '-f', 'infra/compose.auth-integration.yaml'
)
```

Use a recent Compose with `!override` support (the inspected laptop has 5.5.1). The override replaces the original port mapping with only `127.0.0.1:8100`; it does not expose an extra port 8000. The database default network is internal. The frontend API network is a regular project-owned bridge so Docker can publish the backend's loopback diagnostic port. Only backend joins both; PostgreSQL has no host port and stays on the private default network. Credentials, network and volume are separate from `open-career-dev`.

```powershell
& docker @integrationCompose config --quiet
& docker @integrationCompose build --pull=false backend
& docker @integrationCompose up -d --wait --wait-timeout 60 db
& docker @integrationCompose run --rm --no-deps backend python manage.py check
& docker @integrationCompose run --rm --no-deps backend python manage.py makemigrations --check --dry-run
& docker @integrationCompose run --rm --no-deps backend python manage.py test --verbosity 2 --noinput
```

Check each command's exit code before continuing. Tests use a disposable database on this integration PostgreSQL instance. Inspect the real integration database before deliberately applying initial migrations; never reset, fake migrations, or use another chat's mutable test database.

```powershell
& docker @integrationCompose run --rm --no-deps backend python manage.py migrate --noinput
& docker @integrationCompose up -d --wait --wait-timeout 60 backend
```

Starting the frontend and live browser checks must be coordinated after both sets of independent checks pass. Only the assigned integration backend instance may serve these live tests. Keep account fixtures synthetic, uniquely identified, and clean up only records created by those tests. Do not let a mock transport run in the live application or report mocked calls as real accounts.

## Live acceptance and lifecycle

Check actual end-to-end forwarding of CSRF and session cookies; registration followed by explicit sign-in; invalid sign-in; session restoration on refresh; own-account display; sign-out and invalidation; separation between two synthetic accounts; and expected rejection of missing tokens and foreign origins. Check mobile/desktop layouts and keyboard interaction separately. Document commands, fixture cleanup, outcomes and any unavailable browser checks honestly.

Stop only this stack when verification is finished, unless an active coordinated frontend test needs it:

```powershell
& docker @integrationCompose stop -t 10 backend db
```

Stopping preserves this project's volume/network for later work. Do not prune, remove volumes, stop other projects, or start services from the inactive manual frontend checkout. Integration owns this backend lifecycle; frontend asks for a live-test window rather than changing shared services.

Technical basis: [Django trusted origins and cookie settings](https://docs.djangoproject.com/en/5.2/ref/settings/#csrf-trusted-origins), [Compose service networking](https://docs.docker.com/compose/how-tos/networking/), [Compose override merging](https://docs.docker.com/reference/compose-file/merge/#replace-value).
