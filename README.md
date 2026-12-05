# Open Career

Open Career is a planned worldwide platform for job discovery, truthful applicant profiles, private application tracking, and evidence-based career guidance, with participating employers providing application status and useful feedback.

The project is intended for real users and public development. Local Git is initialized on `main`. The initial Django/PostgreSQL backend has been built and checked locally: eight tests, Django system checks, and real database failure/recovery checks passed on 2026-12-06. Both project services are currently stopped. Product features are not implemented yet.

## Start here

- [Agent instructions](AGENTS.md): approval rules, verification, and collaboration.
- [Requirements](docs/requirements.md): product purpose, constraints, and future scope.
- [Architecture](docs/architecture.md): provisional stack, local setup, and unresolved checks.
- [Progress](docs/progress.md): completed work, evidence, and the next approval step.

## Development approach

- Develop and run on the owner's Windows laptop, using isolated dependencies.
- Start only services required for the current step.
- Use Ollama for application AI initially; select a model only after local evaluation.
- Use synthetic data. Keep secrets, real CVs, uploads, recordings, model weights, dependencies, and build outputs outside Git.
- Obtain approval before each step, including installations, downloads, Git actions, and remote effects.
- Make small, meaningful commits after approved changes and checks. Never create filler commits to inflate activity.

## Planned repository layout

`backend/`, `docs/`, and `infra/` now exist. Frontend, AI, and CI directories remain planned.

```text
frontend/              Website and frontend tests
backend/               Django models, accounts, APIs, permissions, tasks, tests
ai/                    Reusable Python package: providers, analysis, prompts, evaluations
docs/                  Requirements, architecture, contracts, decisions, progress, handoffs
infra/                 Development and deployment configuration
.github/workflows/     Approved automated checks
```

The intended public GitHub repository is `imaddaya/open-career`. It has not been created in this workflow, and no remote is configured. Future commits, GitHub repository creation, and pushing require the corresponding approvals.

## Running the project

The initial download/build/test step is complete. Obtain approval before future builds, downloads, service operations, or Git writes as described in `AGENTS.md`. Existing old-project Docker resources must remain untouched.

The initial files are:

- [Django configuration](backend/config/settings.py), [health views](backend/health/views.py), and [tests](backend/health/tests.py).
- [Backend Dockerfile](backend/Dockerfile), [direct dependency inputs](backend/requirements.txt), and [hashed runtime lock](backend/requirements.lock).
- [Compose configuration](infra/compose.yaml) and [empty credential example](.env.example).

Compose uses the explicit project name `open-career-dev`, a project-owned database volume/network, and no fixed container names or external volumes. PostgreSQL has no published host port. The backend's planned port is `127.0.0.1:8000`; only the host port can be changed with `BACKEND_PORT`. Automatic image pulls are disabled; an explicit build can still download its base image and packages and requires approval.

The root `.env.example` deliberately has blank secrets. A private ignored root `.env` was generated locally during approved setup; its values are not committed or documented. On a fresh checkout, generate new private values only under the approved setup step. Never overwrite an existing `.env` without approval or use real CVs/production credentials. The Docker build context excludes local secrets and runtime data.

From the repository root, configuration can be parsed with:

```powershell
docker compose --env-file .env.example -p open-career-dev -f infra/compose.yaml config --quiet
```

This command should fail with blank secrets. The approved static check supplied temporary synthetic values in its own process, parsed the configuration, then discarded the values; no private configuration file was created.

These backend checks ran successfully after approved image downloads, dependency locking, builds, and private local configuration:

```powershell
docker compose --env-file .env -p open-career-dev -f infra/compose.yaml run --rm --no-deps backend python manage.py check
docker compose --env-file .env -p open-career-dev -f infra/compose.yaml run --rm --no-deps backend python manage.py test health --verbosity 2
docker compose --env-file .env -p open-career-dev -f infra/compose.yaml run --rm --no-deps backend python -m pip check
```

The eight unit tests mock database calls; a separate live check verified real PostgreSQL connectivity. Readiness returned HTTP 200 with the database available, HTTP 503 after only this project's database stopped, and HTTP 200 after its restart. Liveness remained HTTP 200 during the outage. PostgreSQL's cluster identifier was unchanged across restart. Both services were stopped afterward; project containers and persistent storage remain available locally.

After approval, start or stop only this project's services from the repository root:

```powershell
docker compose --env-file .env -p open-career-dev -f infra/compose.yaml up -d --wait --wait-timeout 60 backend
docker compose --env-file .env -p open-career-dev -f infra/compose.yaml stop -t 10 backend db
```

No migrations or accounts are created automatically. The development server reports unapplied auth/contenttypes/session migrations; these were intentionally left unapplied. Choose the application's user model before the first application migrations. Health readiness checks connectivity, not schema readiness.

Initial public operational endpoints (available when the project services are started):

| Request | Intended response |
| --- | --- |
| `GET /api/health/` | HTTP 200 with `{"status":"ok"}`; no database dependency |
| `GET /api/health/ready/` | HTTP 200 with `{"status":"ready"}` if `SELECT 1` succeeds; otherwise HTTP 503 with `{"status":"unavailable"}` |

Health responses are not cached and expose no private data or database exception details. Unsupported HTTP methods return 405. Future REST Framework endpoints require authentication by default; operational health checks are intentionally public.

This is a development foundation using Django's development server. The six runtime distributions are version/hash locked for CPython 3.13/Linux x86_64; Python/PostgreSQL images are pinned by linux/amd64 manifest digest. Builds enforce binary-only, hash-checked dependency installation. Frontend, CV processing, jobs, AI, email delivery, and background workers are not implemented; production deployment has not been validated.

## Contributing and licensing

Contribution and licensing policies have not been selected yet. They must be agreed before inviting external contributions; intended public visibility alone does not grant a software license.
