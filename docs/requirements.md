# Open Career requirements

Status: starting product brief, captured before implementation. Scope and shared architecture changes require owner approval.

## Purpose

A worldwide platform combining:

- Job discovery across permitted sources, with duplicate removal and listing freshness.
- Applicant profiles, truthful CV versions, and private application tracking.
- Evidence-based job recommendations and practical improvement plans.
- Participating employers providing application status and useful feedback.

## Owner and development constraints

- Project and repository folder name: `open-career`; product name: Open Career.
- Public GitHub source repository: [imaddaya/open-career](https://github.com/imaddaya/open-career). On 2026-12-08 the owner authorized integration to commit/push reviewed and tested milestones without asking each time. Use meaningful changes, never artificial activity; follow AGENTS for review and remaining boundaries.
- Development computer: Windows laptop, reported 16 GB RAM, NVIDIA RTX 3050 laptop GPU with 6 GB VRAM, and a 500 GB NVMe SSD. Hardware details and GPU driver are not yet verified.
- The initial setup check found approximately 72.03 GiB free on C: out of 475.77 GiB. Free space is a dated observation, not a continuing guarantee.
- The owner has ChatGPT Plus and wants Codex to perform development while explaining the work.
- Develop and run locally with isolated dependencies. Remote development/runtime services are a last resort requiring an explanation of purpose, necessity, free limits and costs, and approval.
- Start application AI locally through Ollama. No additional paid API usage without explicit approval.
- The owner replaced per-step approvals on 2026-12-06 and reinforced this on 2026-12-08: proceed with safe local work within the assigned task without repeated permission requests. Follow `AGENTS.md` for required tool prompts, remaining explicit boundaries and reporting rules.

## Jobs

- Preserve original source links and identifiers.
- Check and record each source's access and reuse conditions before integration. Linking back does not automatically authorize copying complete listings.
- Support employer-submitted jobs and future approved partnerships.
- Identify the hiring branch, its country/city, and the actual job location as distinct information.
- Record onsite, hybrid, or remote arrangements.
- Record eligible working countries and timezone restrictions where stated.
- Separate required skills from optional skills.
- Require a sourced or employer-confirmed salary range for publication, including currency and pay period. Never invent salary information.
- Keep incomplete imports pending rather than silently fabricating required fields.
- Remove duplicates while retaining source provenance and support listing freshness checks. Exact matching, expiration, and refresh policies need a later design decision.

## Applicants

- Start with a personal email/password account. Identity remains independent of employment; future company hiring memberships grant separate permissions rather than requiring a mutually exclusive recruiter account type. Recruiter features are deferred while the basic applicant account is built.
- Signup must verify an emailed six-digit code within 30 minutes before an active account is created. Resends invalidate all previous codes. Email codes for login are enabled by default and can be enabled/disabled through password-plus-email-confirmed account settings. Follow `docs/api/email-verification.md` for the approved v2 flow, throttles and private delivery boundary.
- Signup/new reset passwords require 15–128 characters and reject common, all-numeric or personally similar passwords; allow spaces/passphrases without forced character mixtures. Existing shorter passwords remain usable for login. The owner selected forgot-password email recovery on 2026-12-08: use single-use expiring codes, unchanged account state before proof, protected new-password validation, session invalidation and explicit login after reset. Follow `docs/api/password-recovery.md`; real owner password changes are manual acceptance, never automated fixture work.
- Let applicants review and correct information extracted from their CV.
- Owner selected the first private applicant-profile slice on 2026-12-08: optional headline/location/about and portfolio/GitHub links, visible/editable only by the verified current owner. Follow `docs/api/applicant-profile.md`. Store supplied values truthfully, with no inferred/sample content, automatic link fetching, public profile or CV upload in this slice.
- Maintain one truthful master profile and role-focused CV versions.
- Owner authorized the first private CV file slice on 2026-12-09: one current PDF up to 5 MiB, owner-only upload/download/replace/delete, isolated private local storage, version/session preconditions and queued cleanup. Follow `docs/api/private-cv.md`. Extraction, historical CV versions, malware scanning and AI are not implemented by this slice; use synthetic files until the affected real-user launch rules are reviewed.
- Record the exact CV version submitted for each application.
- Track applications, interviews, feedback, and next actions privately.
- Explain recommendations with supporting evidence.
- Distinguish missing evidence, uncertain information, and confirmed gaps.
- Suggest useful improvements to applicants' existing projects.
- Do not promise that improvements guarantee employment.
- AI suitability judgments must not automatically exclude applicants. Disputed or uncertain cases need correction and human review.

## Employers

- Verify company/recruiter accounts and enforce appropriate permissions. Verification criteria must be defined before implementation.
- Support application status updates and optional structured feedback.
- Base notifications on actual recorded status changes.
- Label employer feedback separately from AI suggestions.
- Use a local email inbox or console during development. Obtain approval before enabling real external email.

## GitHub analysis

- Read only public or explicitly authorized repositories.
- Start read-only.
- Link findings to specific files and commits.
- Examine testing, documentation, structure, and relevant project evidence.
- Test-file presence alone does not prove test quality.
- Do not execute untrusted project code in the application server.

## AI behavior and evaluation

- Use a replaceable model-provider interface with Ollama as the initial local provider.
- Keep the initial `ai/` implementation a reusable Python package rather than a duplicate backend service.
- Measure quality, grounding, useful recommendations, speed, RAM, and VRAM on local hardware before selecting a model.
- Mock model calls in ordinary automated tests. Maintain separate AI evaluations.
- Keep uncertainty visible and provide paths for applicant correction and human review.
- Do not fabricate profile evidence, assessment outcomes, salaries, or employer feedback.

## Privacy, storage, and quality

- Use synthetic test data.
- Keep secrets, real CVs, uploads, recordings, downloaded model weights, dependencies, and build outputs outside Git.
- Store private documents with access controls, supporting local development first and S3-compatible storage later.
- Include meaningful normal-case, failure-case, permission, and isolation checks as features are implemented.
- Never claim checks passed when they were skipped, unavailable, or failed.
- Use small, coherent changes and meaningful commits. Do not inflate commit counts to simulate project maturity.
- Define retention/deletion, source-specific permissions, employer verification, and launch requirements before the affected real-user features are released.

## Later roadmap

These items are future scope, not authorization to implement them now:

- Short practical assessments and human-reviewed walkthroughs.
- Recordings only with informed consent, controlled access, deletion rules, and an appropriate alternative.
- Evidence-supported employer recommendations with human review.
- MCP integrations.
- AI workflows, user-approved automation, and configurable workflow templates for non-programmers.
- Separate feature chats using isolated Git worktrees and feature branches, after the foundation is ready. Agree on file ownership and API contracts first; review and integrate changes one at a time.

## Repository organization

Use one repository:

| Directory | Responsibility |
| --- | --- |
| `frontend/` | Website and frontend tests |
| `backend/` | Database models, accounts, APIs, permissions, tasks, backend tests |
| `ai/` | Reusable Python analysis, provider connections, prompts, tests, evaluations |
| `docs/` | Requirements, architecture, API contracts, decisions, roadmap, progress, chat handoffs |
| `infra/` | Development and deployment configuration |
| `.github/workflows/` | Approved automated checks |

Keep shared coding-agent instructions in root `AGENTS.md`. `frontend/`, `backend/`, `docs/`, and `infra/` now exist for the local account slice; create other implementation directories only as needed within assigned steps.

## Proposed technology direction

Next.js, React, TypeScript, Tailwind CSS; Python, Django, Django REST Framework; PostgreSQL with initial full-text search; Celery and RabbitMQ only when needed; Ollama behind a replaceable provider interface; private local storage with later S3 compatibility; GitHub, Docker, and appropriate automated checks.

See [architecture](architecture.md) for the provisional local arrangement, documentation evidence, and outstanding checks. This brief does not authorize installations, Git operations, or implementation.
