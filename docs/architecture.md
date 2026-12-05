# Provisional architecture

Status: documentation proposal only. Recording this proposal is approved; installations, environment configuration, application implementation, and shared architecture changes require their own approved steps.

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

Documentation was reviewed on 2026-12-04. These are candidate series, not installed or locked dependencies. Use current compatible patch releases and record exact versions/locks in an approved setup step.

- Next.js with React, TypeScript, and Tailwind CSS. Official Next.js requirements list Node.js 20.9 or newer and Windows support. The observed Node.js 24.21.0 meets that minimum; no build or runtime test has run. [Next.js installation](https://nextjs.org/docs/app/getting-started/installation)
- Python 3.13 with Django 5.2 LTS and a compatible REST Framework release. Django 5.2 supports Python 3.13; REST Framework lists Django 5.2 and Python 3.13. Django 5.2 extended support runs to April 2028. It is a supported LTS choice, not a claim that it is the newest Django series. [Django compatibility](https://docs.djangoproject.com/en/5.2/faq/install/), [support policy and dates](https://www.djangoproject.com/download/), [REST Framework requirements](https://www.django-rest-framework.org/)
- PostgreSQL: choose a supported release and current compatible Psycopg 3 driver before setup. Django 5.2 supports PostgreSQL 14 and newer; this minimum is not a recommendation to install version 14. [Database compatibility](https://docs.djangoproject.com/en/5.2/ref/databases/)
- Use PostgreSQL full-text search initially. An additional search server is not proposed for the first implementation. Language configuration, ranking, and indexes need feature-specific design. [Django PostgreSQL search](https://docs.djangoproject.com/en/5.2/ref/contrib/postgres/search/)

## Proposed local isolation

Use Linux containers for frontend, backend, and PostgreSQL, orchestrated with Docker Compose. Keep source files in the local repository and runtime dependencies in container images/volumes. This avoids requiring a separate Windows Python installation for the containerized backend.

Docker Desktop and supporting virtualization are host prerequisites, not project-contained dependencies. Existing Windows/WSL/Docker components were inspected and Docker Desktop startup/engine access was approved and verified on 2026-12-05. No installation, application environment configuration, or image download has been approved yet.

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

Sandbox restrictions initially blocked CIM/WSL inventory and Docker's local named pipe. The approved checks succeeded outside the sandbox. Docker Desktop was started from its existing installation and remains running after this step. No images were pulled, existing containers started/removed, or application services configured.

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
- Real external email: disabled during development. Use Django's console backend or an approved local inbox. Notifications must derive from recorded status changes.
- CI, external integrations, hosting, and deployment: design and enable in later approved steps. A GitHub workflow can run remotely and must not be enabled implicitly.

## Data and trust boundaries

- Keep real CVs, uploads, recordings, model weights, secrets, dependencies, and generated outputs out of Git; use synthetic fixtures.
- The backend must check ownership/role permissions for private documents and application data. A local directory alone is not an authorization mechanism.
- Enforce listing publication requirements, including salary provenance, on the backend. Incomplete imports remain pending.
- Treat repository contents and CV text as untrusted input. Do not execute analyzed repository code on the application server.
- Keep employer feedback distinct from model output and preserve evidence/uncertainty. AI judgments cannot automatically exclude applicants.

## Outstanding decisions and checks

1. Local prerequisite inspection and Docker engine access are complete. Verify the first project container only after its configuration and any required image downloads are approved.
2. Agree on host tools, installation locations, download sizes, storage/memory budgets, and lifecycle/cleanup before installation.
3. Choose exact compatible package/image versions and a supported PostgreSQL series; lock dependencies and verify real builds/tests.
4. Specify local ports, secrets handling, database/storage persistence, and container-to-Ollama networking before configuration.
5. Define the first small feature, API contract, permission boundaries, and acceptance checks before implementation.
6. Establish a tested committed baseline and file ownership before parallel feature chats/worktrees.
7. Select a license, contribution policy, and real-user launch/privacy requirements before public collaboration or launch as applicable.

Docker Desktop has been started and its engine inspected. No Open Career application service has been started, installed, or benchmarked, and no local AI model has been evaluated.
