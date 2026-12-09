# Open Career

Open Career is a planned worldwide platform for job discovery, truthful applicant profiles, private application tracking, and evidence-based career guidance, with participating employers providing application status and useful feedback.

The project is intended for real users and public development. The local Next.js and Django/PostgreSQL account flow includes mandatory signup email codes, optional login codes, protected security settings, forgot-password recovery, session restoration, sign-out and private applicant profiles. Profiles support optional headline, location, introduction, portfolio and GitHub links. Private CV controls support one PDF up to 5 MiB, upload/download/replace/delete and owner/version protection, with files outside Git in a private local volume. Checks passed on 2026-12-09: 122 backend tests in each settings mode, 216 frontend tests, type/lint/both build checks and real browser/forwarded API checks. Email uses a private local outbox by default. On the configured laptop, owner-approved SMTP is active and Gmail accepted one test message; the owner confirmed transport receipt and reported successful real signup/code entry. Real password-reset mailbox acceptance remains a manual step. This is local development, not a public deployment. Job discovery, CV extraction, AI, employer features and public-launch hardening remain future work.

## Start here

- [Agent instructions](AGENTS.md): approval rules, verification, and collaboration.
- [Requirements](docs/requirements.md): product purpose, constraints, and future scope.
- [Architecture](docs/architecture.md): provisional stack, local setup, and unresolved checks.
- [Progress](docs/progress.md): completed work, evidence, and the next approval step.
- [Account API contract](docs/api/accounts.md): routes, session/CSRF flow, privacy boundaries, and frontend integration requirements.
- [Email verification flow](docs/api/email-verification.md) and [sender setup](docs/email-setup.md): 30-minute signup codes, optional login codes, limits and private SMTP configuration.
- [Password recovery](docs/api/password-recovery.md): forgot-password codes, new-password rules, session invalidation and reset notifications.
- [Private applicant profiles](docs/api/applicant-profile.md): optional personal fields, owner-only access and safe partial saves.
- [Private CV API](docs/api/private-cv.md) and [local file storage](docs/private-cv-storage.md): PDF limits, owner/version checks, attachment downloads and cleanup retry.
- [View code and run locally](docs/local-preview.md): VS Code, the website preview, backend diagnostics, and project start/stop commands.
- [Run all local checks](docs/local-checks.md): one PowerShell command for isolated tests/builds, image/source validation and live preview checks.

## Development approach

- Develop and run on the owner's Windows laptop, using isolated dependencies.
- Start only services required for the current step.
- Use Ollama for application AI initially; select a model only after local evaluation.
- Use synthetic data. Keep secrets, real CVs, uploads, recordings, model weights, dependencies, and build outputs outside Git.
- Complete necessary routine work under the current task; ask for optional choices and consequential actions according to `AGENTS.md`.
- Make small, meaningful commits after approved changes and checks. Never create filler commits to inflate activity.

## Planned repository layout

`frontend/`, `backend/`, `docs/`, and `infra/` now exist. AI and CI directories remain planned.

```text
frontend/              Website and frontend tests
backend/               Django models, accounts, APIs, permissions, tasks, tests
ai/                    Reusable Python package: providers, analysis, prompts, evaluations
docs/                  Requirements, architecture, contracts, decisions, progress, handoffs
infra/                 Development and deployment configuration
.github/workflows/     Approved automated checks
```

The public source repository is [imaddaya/open-career](https://github.com/imaddaya/open-career), configured locally as `origin`. Local commits and GitHub pushes are separate: a commit saves this laptop's history, and a push publishes those commits. Integration is authorized to publish meaningful reviewed/tested milestones under `AGENTS.md`; this does not deploy the website.

## Running the project

For the tested account website on the configured laptop, use [the preview guide](docs/local-preview.md): browser address `http://127.0.0.1:3100/`, with a separate integration backend diagnostic endpoint at `http://127.0.0.1:8100/api/health/ready/`. The guide covers both Compose projects and private local setup requirements. GitHub publication does not start the website.

The initial download/build/test step is complete. Follow the necessary-work and approval boundaries in `AGENTS.md` for future operations. Existing old-project Docker resources must remain untouched.

The initial files are:

- [Django configuration](backend/config/settings.py), [health views](backend/health/views.py), and [tests](backend/health/tests.py).
- [Backend Dockerfile](backend/Dockerfile), [direct dependency inputs](backend/requirements.txt), and [hashed runtime lock](backend/requirements.lock).
- [Compose configuration](infra/compose.yaml) and [empty credential example](.env.example).

The original backend-only Compose uses the explicit project name `open-career-dev`, a project-owned database volume/network, and no fixed container names or external volumes. PostgreSQL has no published host port. Its backend port is `127.0.0.1:8000`; only the host port can be changed with `BACKEND_PORT`. Automatic image pulls are disabled; explicit builds may contact package/image registries and follow the isolated-download/material-effect rules in `AGENTS.md`.

The root `.env.example` deliberately has blank secrets. A private ignored root `.env` was generated locally during approved setup; its values are not committed or documented. On a fresh checkout, generate new private values only under the approved setup step. Never overwrite an existing `.env` without approval or use real CVs/production credentials. The Docker build context excludes local secrets and runtime data.

From the repository root, configuration can be parsed with:

```powershell
docker compose --env-file .env.example -p open-career-dev -f infra/compose.yaml config --quiet
```

This command should fail with blank secrets. The approved static check supplied temporary synthetic values in its own process, parsed the configuration, then discarded the values; no private configuration file was created.

These backend checks ran successfully. The full suite now needs the project database, creates a disposable `test_open_career_dev` database, and destroys only that test database afterward. Use synthetic fixtures only:

```powershell
docker compose --env-file .env -p open-career-dev -f infra/compose.yaml up -d --wait --wait-timeout 60 db
docker compose --env-file .env -p open-career-dev -f infra/compose.yaml run --rm --no-deps backend python manage.py check
docker compose --env-file .env -p open-career-dev -f infra/compose.yaml run --rm --no-deps backend python manage.py makemigrations --check --dry-run
docker compose --env-file .env -p open-career-dev -f infra/compose.yaml run --rm --no-deps backend python manage.py test --verbosity 2 --noinput
docker compose --env-file .env -p open-career-dev -f infra/compose.yaml run --rm --no-deps backend python -m pip check
docker compose --env-file .env -p open-career-dev -f infra/compose.yaml stop -t 10 backend db
```

Health/integration-boundary and transport-configuration tests run without application database queries; account/model/verification/recovery/profile/CV tests use real PostgreSQL in a disposable test database. The current suite passed 122/122 under both integration and original settings; CV tests use isolated temporary storage. Separate live checks verified database failure/recovery, account flows, email-code expiry/replacement/settings, recovery/session invalidation, private profile saves, CV upload/download/replace/delete, CSRF and isolation. The original development services remain stopped. The separate website preview's lifecycle is recorded in the progress log and preview guide.

When the original backend-only environment is needed, start or stop only its services from the repository root:

```powershell
docker compose --env-file .env -p open-career-dev -f infra/compose.yaml up -d --wait --wait-timeout 60 backend
docker compose --env-file .env -p open-career-dev -f infra/compose.yaml stop -t 10 backend db
```

Migrations are not run automatically on startup. The custom `accounts.User` model was added before the first migrations, which have now been applied locally. On a fresh checkout, create/update the project schema deliberately before starting account features:

```powershell
docker compose --env-file .env -p open-career-dev -f infra/compose.yaml run --rm --no-deps backend python manage.py migrate --noinput
```

The database must be running for migration commands. No personal/admin users are seeded. Health readiness checks connectivity, not schema readiness. See the account contract for cookie/CSRF flow and the preview guide for the browser account screens.

Initial public operational endpoints (available when the project services are started):

| Request | Intended response |
| --- | --- |
| `GET /api/health/` | HTTP 200 with `{"status":"ok"}`; no database dependency |
| `GET /api/health/ready/` | HTTP 200 with `{"status":"ready"}` if `SELECT 1` succeeds; otherwise HTTP 503 with `{"status":"unavailable"}` |

Health responses are not cached and expose no private data or database exception details. Unsupported HTTP methods return 405. Future REST Framework endpoints require authentication by default; operational health checks are intentionally public.

This is local development using Django's and Next.js's development servers. The six backend runtime distributions remain version/hash locked for CPython 3.13/Linux x86_64; Python/PostgreSQL images are digest-pinned. The frontend has its own exact package inputs, integrity lock and pinned Node image; see its [README](frontend/README.md). Verification, durable authentication limits and encrypted SMTP configuration are implemented. Real mailbox reset acceptance, authenticated account changes, public abuse/security review, CV processing, jobs, AI and background workers remain pending; public account registration/production deployment is not ready.

## Contributing and licensing

Contribution and licensing policies have not been selected yet. They must be agreed before inviting external contributions; intended public visibility alone does not grant a software license.
