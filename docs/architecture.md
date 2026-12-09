# Provisional architecture

Status: local account/profile/private-CV frontend/backend independently checked and jointly smoke-tested through 2026-12-09. Account/session/profile/CV migrations are applied in the integration database. The original backend stack is stopped; the separate preview is intentionally running for the owner's manual test. See the preview guide/progress log for lifecycle and limits. Future work follows the necessary-work/approval boundaries in AGENTS.

The owner wants development and application execution on the Windows laptop. Project dependencies must be isolated. Remote development/runtime services are a last resort, with purpose, necessity, free limits, and possible costs explained before approval.

## Component boundaries

| Component | Planned responsibility |
| --- | --- |
| `frontend/` | Next.js/React user interface, TypeScript, Tailwind CSS |
| `backend/` | Django/REST Framework API, identity, ownership/role permissions, application data, private document access |
| PostgreSQL | Persistent relational data and initial full-text job search |
| `ai/` | Reusable Python package imported by backend/approved workers, with providers, evidence analysis, prompts, tests, evaluations |
| Ollama | Local model inference, accessed through a replaceable provider interface |
| Celery and RabbitMQ, later | Background work only once a feature needs it |
| Private document storage | Local access-controlled storage initially; S3-compatible adapter later |

The frontend calls the backend API. The backend owns authorization and private storage access, queries PostgreSQL, and uses the AI package. The AI package connects to Ollama through a provider interface. The browser must not access private document paths, database credentials, or an unrestricted model endpoint directly.

Initially the AI package is not a second web service. API contracts, database schemas, permission rules, and task delivery semantics will be specified before their implementations.

## Candidate versions and compatibility

The frontend is now implemented with its exact dependency lock and Node image pin; see [frontend setup and verification](../frontend/README.md). Earlier prerequisite/selection observations below are historical; they do not replace the frontend's current lock and checked build.

Stack documentation was reviewed on 2026-12-04, with a version/image review on 2026-12-05 and exact wheel metadata review on 2026-12-06. The direct versions below are installed inside Open Career's backend image. The six-distribution runtime closure is pinned with wheel hashes in `backend/requirements.lock` for CPython 3.13/Linux x86_64 (Django, REST Framework, Psycopg, Psycopg Binary, asgiref 3.13.0, sqlparse 0.6.1). The Dockerfile enforces binary-only, hash-checked installation. Python/PostgreSQL platform manifest digests are pinned in Dockerfile/Compose; other architectures need reviewed inputs.

- Next.js with React, TypeScript, and Tailwind CSS. Official Next.js requirements list Node.js 20.9 or newer and Windows support. The observed Node.js 24.21.0 meets that minimum; no build or runtime test has run. [Next.js installation](https://nextjs.org/docs/app/getting-started/installation)
- Python 3.13 with Django 5.2 LTS and a compatible REST Framework release. Django 5.2 supports Python 3.13; REST Framework lists Django 5.2 and Python 3.13. Django 5.2 extended support runs to April 2028. It is a supported LTS choice, not a claim that it is the newest Django series. [Django compatibility](https://docs.djangoproject.com/en/5.2/faq/install/), [support policy and dates](https://www.djangoproject.com/download/), [REST Framework requirements](https://www.django-rest-framework.org/)
- PostgreSQL: choose a supported release and current compatible Psycopg 3 driver before setup. Django 5.2 supports PostgreSQL 14 and newer; this minimum is not a recommendation to install version 14. [Database compatibility](https://docs.djangoproject.com/en/5.2/ref/databases/)
- Use PostgreSQL full-text search initially. An additional search server is not proposed for the first implementation. Language configuration, ranking, and indexes need feature-specific design. [Django PostgreSQL search](https://docs.djangoproject.com/en/5.2/ref/contrib/postgres/search/)

### Initial backend inputs

| Component | Scaffold selection | Evidence |
| --- | --- | --- |
| Python base | `python:3.13.18-slim-trixie` | [Official Docker image definitions](https://github.com/docker-library/official-images/blob/master/library/python) |
| Django | `5.2.20` (5.2 LTS) | [Supported releases](https://www.djangoproject.com/download/) |
| REST Framework | `3.18.3` | [Release notes](https://www.django-rest-framework.org/community/release-notes/) |
| Psycopg | `psycopg[binary]==3.3.9` | [Package release](https://pypi.org/project/psycopg/) |
| PostgreSQL image | `postgres:17.12-trixie` | [Official Docker image definitions](https://github.com/docker-library/official-images/blob/master/library/postgres), [version support](https://www.postgresql.org/support/versioning/) |

The earlier local inventory found `postgres:17` containing 17.10, not the selected 17.12 patch, and no standalone Python base image. The owner instructed us to leave all old-project images/containers/data untouched and not use their environments. The selected official images were downloaded by digest for Open Career; no old application image or database volume is referenced. Necessary isolated downloads within an assigned task require disclosure of network/storage effects and any tool-required prompt, under the updated AGENTS workflow; do not add a separate chat approval for routine local work.

## Proposed local isolation

Use Linux containers for frontend, backend, and PostgreSQL, orchestrated with Docker Compose. Keep source files in the local repository and runtime dependencies in container images/volumes. This avoids requiring a separate Windows Python installation for the containerized backend.

Docker Desktop and supporting virtualization are host prerequisites, not project-contained dependencies. Existing Windows/WSL/Docker components were inspected and Docker Desktop startup/engine access was verified on 2026-12-05. Configuration files, private runtime credentials, selected downloads, builds, and local runtime tests were subsequently approved/completed on 2026-12-06. Dependencies are installed only inside project images, not globally on Windows.

Docker Desktop is free for personal use under the reviewed terms; professional use has eligibility conditions. Recheck licensing if the project's organization or use changes. Images, build caches, volumes, and WSL storage still consume local SSD space. [Docker Windows setup and licensing](https://docs.docker.com/desktop/setup/install/windows-install/)

Start only the services needed by the current feature. Use a project-specific Compose name, persistent database volume, ignored runtime configuration, and local-only exposed endpoints where possible. During parallel feature development, assign separate Compose project names, ports, database instances/volumes, and private storage to avoid shared mutable state.

Select and measure memory/storage limits before running a full development stack alongside AI. The reported 16 GB RAM and observed free SSD space do not prove that every service plus every model can run comfortably at once.

### Verified local prerequisites (2026-12-05)

| Check | Observation |
| --- | --- |
| Windows | Windows 11 Home, 64-bit, build 26300 |
| CPU/RAM | Intel Core i5-13420H; approximately 16 GB physical RAM |
| Available resources before Docker startup | Approximately 4.55 GiB available RAM; 74.43 GiB free of 475.77 GiB on C:; point-in-time observations |
| WSL | 2.7.11.0; Ubuntu and Docker Desktop registered as WSL 2 distributions, both stopped before startup |
| Docker client/Compose | Docker 29.8.0; Compose 5.5.1 |
| Docker Desktop/server | Desktop 4.91.0; Engine 29.8.0, `linux/amd64`, using the WSL 2 kernel |
| Engine resources | Docker reports 12 CPUs and 7.575 GiB total memory; this is not a measurement of application memory consumption |
| Engine inventory | 9 existing images and 4 stopped containers; 0 running containers at inspection |
| NVIDIA GPU | RTX 3050 6GB Laptop GPU, 6144 MiB VRAM, driver 610.91 |

`Get-CimInstance` detected a hypervisor while CPU virtualization capability flags returned false. The flags alone were inconclusive; subsequent `docker version` and `docker info` successfully contacted the running Linux engine. No BIOS or virtualization setting was changed. Actual application container execution and GPU inference remain untested.

Sandbox restrictions initially blocked CIM/WSL inventory and Docker's local named pipe. The approved checks succeeded outside the sandbox. Docker Desktop was started from its existing installation. No images were pulled or existing containers started/removed; application configuration files were added in the subsequent scaffold step, without starting services.

### Initial scaffold and operational API

`infra/compose.yaml` contains only backend and database services under `open-career-dev`. Commands from the repository root explicitly use `--env-file .env` (or `.env.example` for static validation), `-p open-career-dev`, and `-f infra/compose.yaml`. Build and bind-mount paths resolve relative to `infra/` into this project's `backend/` directory.

- No fixed container names or external volumes/networks. PostgreSQL storage is the Compose-owned `open-career-dev_postgres-data` volume. Parallel worktrees must use their own project name, host port, and resources.
- Backend host binding is loopback-only; PostgreSQL publishes no host port. Database host is `db` only within the project network.
- Required secrets have no defaults. `.env.example` contains blank values; static validation uses discarded synthetic process values and never creates `.env`. Django also rejects empty or obvious `replace-` secret values.
- Backend runs as an unprivileged image user, with a read-only root/source mount, temporary `/tmp`, dropped Linux capabilities, and no-new-privileges. The build context allows only the listed Python source and dependency input files.
- Initial memory limits are 768 MiB backend and 512 MiB database, with one CPU and 128 processes each. These are starting limits, not benchmark results.
- Both services use `pull_policy: never` and no restart policy. Necessary isolated image pulls/builds follow the updated AGENTS workflow and required tool permissions; `pull_policy` does not prevent a build from accessing package/image registries.
- No automatic migrations, seed users, external email delivery, or model calls. The later personal-account step added `accounts.User` before the first migrations and applied those migrations deliberately. No recruiter/company accounts are seeded.

`GET /api/health/` is liveness, returning HTTP 200 and `{"status":"ok"}` without a database query. `GET /api/health/ready/` performs `SELECT 1`, returning HTTP 200 and `{"status":"ready"}` for the expected result; database errors or unexpected results return HTTP 503 and only `{"status":"unavailable"}`. These public operational routes are uncached and GET-only (other methods return 405), and disclose no private data or connection errors. They do not prove the application schema or business features are ready. Other future REST Framework APIs require authentication by default.

`backend/health/tests.py` covers public liveness without database access, readiness success, database failure/error redaction, unexpected database output, method restrictions, cache behavior, and the anonymous-denial default for REST APIs. All eight tests passed on 2026-12-06; database calls are mocked. The first run failed in test-class cleanup because method-level patching disturbed Django's connection proxy. Replacing the view's connection reference with a mock fixed cleanup; the rerun passed.

### Runtime verification and limits (2026-12-06)

- Both digest-pinned image pulls and the hash-checked backend build succeeded. Django system checks and `pip check` passed; the image was refreshed after correcting test mocks.
- Live HTTP assertions checked expected status/body and `Cache-Control: no-store`. Both endpoints returned HTTP 200 with PostgreSQL available. After stopping only the project database, liveness stayed 200 and readiness returned 503 with no private error fields. Restarting the database restored readiness to 200; its cluster identifier persisted.
- Runtime inspection confirmed backend user `app`, a read-only root filesystem, all capabilities dropped, and the configured 768 MiB memory limit.
- Observed idle container memory: backend 86.28 MiB, PostgreSQL 21.8 MiB. This is one idle sample, not a capacity/performance benchmark or a measurement of Docker Desktop/WSL host overhead.
- Image logical sizes: Python 176,143,134 bytes, PostgreSQL 665,172,756 bytes, backend 261,229,879 bytes. These sizes share layers and must not be summed as unique disk use. C: had approximately 71.68 GiB free after the checks; host activity and Docker storage overhead affect the change from earlier observations.
- Both Open Career services were stopped with exit code 0. The project volume/network and stopped containers remain; the four pre-existing old containers remained stopped. Nothing was pruned or pushed.
- At that foundation-only checkpoint, auth/contenttypes/session migrations were deliberately not applied. The subsequent personal-account step below introduced the custom user and applied them. The health check still establishes connectivity, not full application/schema readiness. Local AI/GPU inference and production behavior remain untested.

## Personal account foundation

The owner chose to start with the basic applicant account; hiring access remains future work. `accounts.User` extends AbstractUser with email login and no username. Addresses are trimmed/lowercased and protected by a database lower-email unique constraint. Passwords use Django's configured hashing/validators. Signup now holds a temporary pending registration and creates a verified user only after email-code proof. Public inputs cannot grant verification/staff/superuser privileges.

The [account API contract](api/accounts.md) is the shared frontend boundary: CSRF bootstrap, registration, session sign-in/out, and authenticated current-account access under `/api/v1/`. The API uses the existing cookie/session scheme. Plain Django mutation views enforce CSRF before authentication as well; the private `/me/` view uses the authenticated request identity only. Cookies have SameSite=Lax, session cookies are HttpOnly, and responses are uncached. Unknown input fields are rejected.

Company membership/branch permissions, CV processing, and business application records are separate future domains; the user does not have a mutually exclusive applicant/recruiter field. Django staff access is not company hiring authorization. No employer can query personal account data through a company endpoint in this slice because company endpoints do not exist yet.

The separate `profiles` app implements an optional one-to-one `ApplicantProfile` row, with five owner-supplied fields and no backfill. Verified sessions can GET/PATCH only `/api/v1/applicants/me/`; blank reads do not create rows. Partial saves lock the owner, preserve omitted fields and require CSRF plus an expected-owner header to reject stale drafts after account switches. Links are validated and stored without fetching; text is rendered literally. The additive migration is applied to the integration database. The [profile contract](api/applicant-profile.md) defines limits and errors. Combined verification passed 95 backend tests under each settings mode, 165 frontend tests, type/lint/both builds and actual browser/API checks on 2026-12-09; this does not establish public-launch readiness.

The project public schema was inspected and empty before migration creation. Django's generated initial account migration was copied from its dry-run preview (source is mounted read-only) and checked for model drift. The full suite applied all migrations in a disposable PostgreSQL test database, then removed that database. Deliberate `migrate --noinput` initialized the real local project account/session schema without reset/fake migrations or seeded users.

Verification: all 33 tests passed (25 account/model plus 8 health), as did system checks, migration drift, image rebuild, actual migration application, and real HTTP account flows. The live test checked secure hashing, invalid/valid login, CSRF rejection, separate user identities, and session sign-out for two synthetic users, then removed only those fixture users. Services stopped afterward. No new dependency, real email, old-project change, or paid service was needed.

The later [email-code flow](api/email-verification.md) implements mandatory 30-minute signup proof, optional login codes (enabled by default), password-plus-email/session-bound preference changes, keyed code storage and durable send/guess limits. The additive migration preserves existing users; unverified legacy accounts must prove ownership at login. The earlier email-code milestone passed 60 backend/53 frontend tests, with real local browser/forwarded API checks. Private file delivery is the default. Owner-approved SMTP authentication and one-message provider acceptance passed, and the owner confirmed receipt of that transport test. The owner reported successful real signup/code entry. Password recovery now has 77 backend/97 frontend tests, live API/session checks and browser form checks; real reset-mailbox acceptance remains manual. Authenticated account changes, broader public abuse/enumeration review and deployment hardening remain required before public registration.

## Separate local account integration

The `cvs` app stores one optional current file per owner in the project's dedicated private CV volume, with metadata/version separate from the profile. Uploads use bounded multipart parsing and temporary storage, basic PDF envelope checks, server-generated storage keys and owner/version preconditions. Downloads stream attachments after session/owner/version checks, without rendering or public media paths. A database-backed deletion queue retries failed post-commit physical removal after replacement/deletion/account cascade. Read the [CV API](api/private-cv.md) and [storage guide](private-cv-storage.md) for exact behavior and crash/cleanup limitations. Combined verification passed 122 backend tests under both settings modes and 216 frontend tests/types/lint/both builds, plus actual HTTP/browser checks. No malware scanning, CV extraction or AI is included; public upload hardening remains deferred.

The frontend/backend connection is defined in [the integration guide](integration/accounts-local.md). The integration chat owns a separate `open-career-auth-integration` Compose project and database, using `compose.yaml` plus `compose.auth-integration.yaml`, fresh ignored credentials and loopback diagnostic port 8100. A project-owned API bridge connects the frontend and backend; PostgreSQL remains on a separate internal database network. Frontend joins the API network only in its optional integration mode.

The browser uses `http://127.0.0.1:3100` and relative API paths forwarded by Next.js to `http://backend:8000`. A dedicated local settings module accepts only that frontend Origin for CSRF, still requires valid CSRF tokens, and uses distinct integration cookie names because cookies are not port-isolated. The original development settings/stack are unaffected. This is local integration infrastructure; browser forwarding and combined-account checks must pass separately before the frontend slice is complete. No public deployment or API schema change is included.

## Local AI

Ollama supports native Windows and lists the RTX 3050 among supported NVIDIA GPUs. Windows build and NVIDIA driver were inspected as recorded above; Ollama installation, inference, and GPU use have not been tested. GPU support does not establish model suitability, speed, or usable context length. [Windows requirements](https://docs.ollama.com/windows), [GPU support](https://docs.ollama.com/gpu)

Evaluate Ollama's standalone Windows CLI package as a candidate local process so that inference need not depend on container GPU passthrough. This is a proposal, not an installed service. Keep its runtime and model files in an explicitly approved local location outside Git. The reviewed Windows guide lists at least 4 GB for the binary installation and additional model storage; actual selected package/model sizes must be explained before downloading.

Disable cloud features explicitly (for example, `OLLAMA_NO_CLOUD=1` in the approved process configuration). Local-only operation and connectivity must be verified after setup. Container-to-host Ollama access needs an approved binding/network arrangement that does not expose inference unnecessarily to the LAN. Do not change bindings just to make a test pass. [Ollama local FAQ](https://docs.ollama.com/faq)

No model is selected. Compare an appropriately small candidate on synthetic tasks for:

- Grounded extraction and recommendations, including missing/uncertain evidence.
- Latency, throughput, RAM, VRAM, and context-length effects.
- Failure handling and human correction paths.
- License terms and permitted use before product adoption.

Ordinary tests use mock providers; live local-model evaluation is a separate approved activity. No paid/cloud fallback is allowed without explicit approval.

## Deferred components

- Celery and RabbitMQ: add when background processing is required. Celery does not officially support native Windows; run its worker in a Linux container under the proposed setup. Design retries, idempotency, status recording, and notifications before use. [Celery Windows support](https://docs.celeryq.dev/en/stable/faq.html#does-celery-support-windows)
- S3-compatible storage: retain an adapter boundary but start with private local storage. No cloud bucket is needed now.
- Real external email: disabled until explicit private sender setup/activation. The verification implementation uses a Compose-owned private file outbox for development and in-memory mail for tests, with encrypted SMTP available for deliberate owner-mailbox testing; see [email setup](email-setup.md). Notifications must derive from recorded status changes.
- CI, external integrations, hosting, and deployment: design and enable in later approved steps. A GitHub workflow can run remotely and must not be enabled implicitly.

## Data and trust boundaries

- Keep real CVs, uploads, recordings, model weights, secrets, dependencies, and generated outputs out of Git; use synthetic fixtures.
- The backend must check ownership/role permissions for private documents and application data. A local directory alone is not an authorization mechanism.
- Enforce listing publication requirements, including salary provenance, on the backend. Incomplete imports remain pending.
- Treat repository contents and CV text as untrusted input. Do not execute analyzed repository code on the application server.
- Keep employer feedback distinct from model output and preserve evidence/uncertainty. AI judgments cannot automatically exclude applicants.

## Outstanding decisions and checks

1. Local personal-account UI/API integration smoke checks are complete; collect the owner's manual preview feedback and keep public-launch limitations explicit.
2. Initial dependency/image downloads, storage allowance, and service lifecycle were approved. Reassess resources before introducing additional services or AI.
3. Maintain the target-specific hash lock and image digest pins deliberately; verify changed builds and relevant tests under their approved scope.
4. The loopback port, required configuration, runtime isolation, and database cluster persistence were checked. Container-to-Ollama networking remains deferred.
5. Personal-account choice and its initial API contract are established. Decide the next product feature and its permissions before introducing more business models; company hiring access remains deferred.
6. The first frontend chat has an isolated worktree and handoff. Define contracts/file ownership and a tested committed baseline before any further parallel feature assignments.
7. Select a license, contribution policy, and real-user launch/privacy requirements before public collaboration or launch as applicable.

Docker Desktop is installed. The original backend/database stack remains stopped; the separate integration backend/database/frontend preview is running. No local AI model has been downloaded or evaluated, and no product performance benchmark has run.
