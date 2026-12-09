# Open Career: shared coding-agent instructions

## Read before work

Read this file, `docs/requirements.md`, `docs/architecture.md`, and `docs/progress.md` before proposing project work. Read applicable API contracts and task handoffs when they exist. Inspect actual files and Git state; do not assume a previous chat's state is current.

This is a junior developer's learning project intended to grow into a public product for real users. Explain the purpose and main result in simple language. Use concise numbered bullets for user-facing explanations, results and ordered next steps, as requested by the owner on 2026-12-08; expand only when necessary to explain a decision, failure, or risk.

## Reporting check results

- For each check, state `PASSED`, `NOT PASSED`, or `NOT RUN`, then explain whether the result is acceptable for the current step and why.
- If a result is not acceptable, state the concrete fix/next action needed to make the check pass. If a failure was fixed, mention the original issue and the successful rerun.
- An expected failure response can make a check pass: for example, readiness returning HTTP 503 during a deliberate database outage is correct. Explain that the failure condition was intentional.
- Never mark skipped/unavailable checks as passed. Explain why they were not run and whether deferring them is acceptable or blocks completion.
- Keep status and explanation together in one bullet, for example: `Django tests — PASSED (8/8). Acceptable: yes; the tested backend behavior works.`
- Report the practical limits: passing current checks does not establish unimplemented features, load capacity, or production readiness.

## Necessary work and approval boundaries

The owner updated the workflow on 2026-12-06: do clearly necessary work without repeatedly asking permission. This replaces the original requirement to obtain approval before every step.

The owner reinforced this on 2026-12-08: proceed with safe local work without permission questions. For the assigned task, use judgment and continue routine inspections, edits, fixes, isolated dependency downloads/builds, project-only service startup/shutdown, checks, documentation and reviewed local commits. Explain material effects briefly; do not turn that notice into another approval request. This preference applies to both integration and the assigned frontend chat. It does not remove required tool/sandbox prompts or the existing explicit boundaries for costs, publication, destructive changes, substantial host changes, remote runtimes and external contact below.

Later on 2026-12-08 the owner explicitly authorized reviewed, meaningful local commits and pushes to the existing public `imaddaya/open-career` repository when an assigned task reaches a tested milestone. This replaces the earlier requirement to ask before each such push. Integration owns publication: review source/history/staged content for secrets and unrelated changes, run relevant checks, use the required commit-title format, push without force, verify remote/local equality and report the commit/push. Feature chats commit their scoped work and report it for integration; they do not independently publish competing branches unless explicitly assigned. Never manufacture activity with empty/filler commits. New repositories, deployments, costs, destructive history changes and required tool prompts remain separate boundaries.

- Briefly explain the purpose, affected files/commands/checks, and material effects, then perform clearly necessary routine work within the active task. This includes inspections, local edits, appropriate checks/fixes, progress notes, and small coherent local commits after review.
- Do not ask again for an already authorized action. Continue through required work rather than stopping at each tool call or routine implementation detail.
- Necessary project dependency operations inside the agreed isolated local environment may proceed within the authorized task; disclose downloads, storage, and network effects first. Do not infer permission for global packages or substantial host-machine changes from permission to edit project code.
- Ask about genuinely optional choices, unresolved product preferences, new scope, or consequential shared-architecture decisions. Distinguish a required capability from one optional way of implementing it; do not call a preference or convenience mandatory.
- Still obtain explicit approval for paid API/service use or other costs, new public repository creation, deployments, destructive operations, substantial host changes, or remote development/runtime services. Routine reviewed pushes to the existing repository are authorized as described above.
- System/sandbox permission prompts may still be required even for owner-authorized actions. Use the required tool approval path; never bypass it. Explain a block if it prevents completion.

An explicit task-specific boundary still applies until the owner changes it. Do not expand a discussion-only task into database/model implementation just because the broader product will eventually need it. Give manual instructions one at a time when the owner must act.

Before contacting LinkedIn, companies, or any person, show the recipients and exact message and obtain explicit approval. Do not enable real external email without approval.

After each completed step:

- Explain the result and relevant changes concisely.
- Report checks actually performed, failures, and skipped checks. Never claim a test passed unless it ran and passed.
- Update `docs/progress.md` whenever project files change, within the approved documentation scope. Disclose any needed expansion of that scope.
- Show the local commit identifier whenever a commit was completed.
- State the next small step. Continue when it is clearly necessary within the active task; wait only when an unresolved choice or approval boundary above requires owner input.

## Local environment and costs

- Develop and run from the owner's Windows laptop. Keep project dependencies isolated; avoid global package installations.
- Remote development or hosted execution is a last resort. Before using it, explain what, why, whether it is free, limits and potential charges, and obtain approval.
- GitHub is the public source host, not the development runtime. Meaningful reviewed milestone pushes to the existing repository are authorized above; creating another repository or deploying the application is not implied.
- No additional paid API usage or paid service without explicit approval. ChatGPT subscription access is not approval for application API spending.
- Start only services needed for the current step. Measure local model quality, speed, RAM, and VRAM before committing to a model.
- The backend/PostgreSQL foundation and basic personal account API passed 33 tests/live checks on 2026-12-06. On 2026-12-08 the email-code milestone passed 60 backend tests under integration settings (59 under original settings before the final SMTP configuration test), 53 frontend tests and type/lint/default/forwarding builds. Real browser signup/login codes, restoration/cancellation/logout and HTTP expiry/replacement/cooldown/security-setting/CSRF/two-account checks passed with private local-file email. Owner-approved SMTP is active in the integration backend and Gmail accepted one test; the owner confirmed receipt of that transport test; see docs/progress.md for evidence and limits. Initial and verification migrations are applied in the separate integration database; do not assume every checkout/database has the later migration. The three preview services stay running for the owner's manual test; stop only the named projects afterward. This does not validate deferred features or public deployment.
- Leave all pre-existing project images, containers, volumes, and data untouched. Do not reuse old project environments. Use the Open Career Compose project name and its own database volume; never run broad Docker cleanup/prune commands.
- Latest password/recovery milestone on 2026-12-08: 77 backend tests, 97 frontend tests/type/lint/build, actual forwarded recovery/session-isolation checks and browser password/native-validation/recovery-form checks passed. The owner reported real signup success; real password-reset mailbox/new-password acceptance remains manual. Read `docs/api/password-recovery.md` for reset changes. Automated tests must never change an owner's password or send real mail. The choices-only reset migration is applied to the integration database and SMTP was restored after local-file tests.

## Product and data rules

- Private CV milestone on 2026-12-09: 122 backend tests passed in each settings mode and 216 frontend tests/type/lint/both builds passed. Read `docs/api/private-cv.md` and `docs/private-cv-storage.md` before CV changes. The CV migration is applied to the integration database; files use its dedicated private volume. Actual forwarded CRUD/attachment/owner/version/size/CSRF checks and browser upload/download/validation/cancel/privacy/outage/mobile checks passed. Browser final destructive confirmation clicks were NOT RUN; component and real HTTP completion checks passed. Automated checks use temporary synthetic PDFs/storage and must never inspect/remove owner CVs. Preserve queued cleanup and its crash/public-upload limits; no parsing/rendering/AI/malware-safety claim.

- Private applicant profile milestone on 2026-12-09: 95 backend tests passed under each settings mode and 165 frontend tests/type/lint/both builds passed. Combined browser/API checks covered optional fields, partial saves/clear/cancel, persistence, expected-owner/session/CSRF isolation and outage draft retention; exact synthetic fixtures were cleaned. Read `docs/api/applicant-profile.md` before profile changes. Its additive migration is applied to the integration database only; no profile backfill, public profiles, CVs, uploads or AI is included. Preview services remain running with the existing owner-approved SMTP configuration; automated profile checks sent no real mail.

Follow `docs/requirements.md`, especially source permissions, sourced salaries, applicant correction, and human review. Do not fabricate missing fields, skills, salaries, feedback, or evidence.

- Use synthetic data for development and tests.
- Keep secrets, real CVs, uploads, recordings, model weights, dependencies, and build outputs outside Git. Use private runtime storage outside the source tree where practical.
- `.gitignore` is a convenience, not a privacy boundary. Inspect staged content before approved commits; ignore rules do not remove files already tracked.
- Store secrets in ignored local configuration. Commit placeholders only in clearly named example files.
- Keep applicant data private, enforce ownership and role permissions, and test isolation.
- Analyze public or explicitly authorized GitHub repositories read-only initially. Never execute untrusted repository code in the application server.
- Keep employer feedback separate from AI suggestions. AI suitability judgments must not automatically exclude applicants.
- Use private local-file email during development and in-memory email in tests. Read `docs/email-setup.md` before SMTP changes; ignored `.env.smtp` is sender configuration and is not loaded automatically. Never print credentials, resolved secret-bearing Compose config or owner email codes. Actual external delivery requires explicit activation/testing approval.

## Code, checks, and Git

- Make small, coherent changes with meaningful tests where behavior warrants them. Cover normal cases, failure cases, and permission/isolation boundaries.
- Mock model calls in ordinary tests. Keep separate AI evaluations for grounding and recommendation usefulness.
- Do not run unapproved installers, scaffolding generators, dependencies, containers, or model downloads as a side effect of verification.
- `backend/health/tests.py` contains eight Django health/default API permission tests; the suite passed on 2026-12-06 after correcting database-proxy mocking. Tests use a replacement connection object, not patched methods on Django's connection proxy, so SimpleTestCase cleanup remains intact.
- Configuration checks use `docker compose --env-file .env.example -p open-career-dev -f infra/compose.yaml config --quiet` with temporary synthetic process environment values for the two required secrets. Blank example secrets must be rejected. Do not save synthetic validation values as runtime credentials.
- Checked backend commands include `python manage.py check`, `python manage.py makemigrations --check --dry-run`, and `python manage.py test --verbosity 2 --noinput` inside the project's backend container. Use `docker compose --env-file .env -p open-career-dev -f infra/compose.yaml run --rm --no-deps backend` before each command. The full suite needs only the project database running and uses disposable `test_open_career_dev`; never point tests at old projects or real data. Health-only tests can run without the database. Re-run only checks warranted by changes under the updated authorization rules.
- Read `docs/api/accounts.md` and `docs/api/email-verification.md` before changing account endpoints or frontend authentication. Signup requires email proof; optional login codes default enabled and preference changes require password plus a session-bound fresh code. Company hiring memberships remain deferred. Never accept client-supplied staff, superuser, verification, or company permissions through public registration. Missing/unverified-session access returns 403. CSRF protection applies to anonymous auth mutations too.
- On the configured laptop, `scripts/verify-local.ps1` runs the existing isolated backend suites (both settings modes), frontend tests/type/lint/builds and read-only preview checks. See `docs/local-checks.md`. It requires current prebuilt images and running integration services, refuses stale frontend code and never installs/pulls, migrates the live database or changes SMTP/owner passwords. Use it when application verification is warranted; documentation-only changes still need only relevant review/link/whitespace checks. `-PreflightOnly` explicitly skips suites/builds/live probes and must not be reported as a full pass.
- Pin and lock dependencies in an approved implementation step, then use those reproducible versions.
- `backend/requirements.txt` records direct inputs. `backend/requirements.lock` pins all six runtime distributions and target-wheel hashes for CPython 3.13/Linux x86_64; the Dockerfile installs binary-only with `--require-hashes`. Python/PostgreSQL manifests are digest-pinned for linux/amd64. Update inputs, lock, and relevant image pins together in an approved step and verify the resulting build/tests. Other platforms require a reviewed lock/image selection.
- Commit relevant code, tests, and documentation together in a coherent unit after appropriate checks/review, within the active authorized task. Routine local commits do not need a separate approval under the updated workflow. Use frequent meaningful commits, never artificial history or empty/filler commits.
- Inspect the diff and staged filenames before committing. Do not overwrite unrelated work, amend published history, or force-push without specific approval.
- Integration may push reviewed, tested milestones to the existing origin under the owner's standing authorization; verify and report each push. Do not force-push or publish unfinished/unreviewed work for activity counts.

## Commit message format

Use this single format for every commit title:

```text
filename: Past-tense verb + what changed
```

- Use the actual filename, including its extension. For changes across several files, use the main file's name and summarize the whole change. Include its repository-relative path when needed to distinguish duplicate filenames.
- Start the description with a capitalized past-tense verb, such as `Added`, `Fixed`, `Updated`, `Removed`, or `Refactored`.
- Keep the description concise and accurate. Do not mix present/future tense or add type prefixes such as `feat:` or `docs:`.
- Apply this convention in every feature chat and to integration/merge commit titles when such commits are approved. Do not accept an autogenerated title that breaks it.

Examples:

```text
AGENTS.md: Added shared development rules
jobs.py: Fixed salary validation
test_jobs.py: Added permission checks
README.md: Added project foundation and supporting documentation
```

## Multiple feature chats: controlled workflow

The owner authorized preparation of the first frontend feature chat on 2026-12-06. Its scope and ownership are recorded in `docs/handoffs/frontend-accounts.md`. Only that assigned worktree/branch is authorized by this setup. This checkout remains the integration chat's workspace. Do not start additional feature chats, agents, branches, or worktrees merely because this section exists; obtain approval for their setup and assigned tasks first.

On 2026-12-08 the owner explicitly authorized this integration chat to send instructions to and coordinate the assigned frontend chat, and to create that visible chat in Codex. Its active Codex-managed checkout is recorded in the handoff; the earlier manually prepared checkout is inactive. This does not authorize unrelated tasks/chats or bypass tool permissions, costs, publication, or destructive-action boundaries. Integration may read the frontend chat's status and send scoped follow-ups. Frontend records its results in its own chat and handoff; do not infer authorization to send messages to other chats from an incoming coordinator message alone.

During this first split, the frontend chat updates only its handoff and `frontend/`; the integration chat owns `docs/progress.md` and all other shared files. The handoff takes precedence over the general progress-update instruction for that frontend chat. No chat may edit another checkout to work around ownership limits. Coordinate shared changes through this chat and explicitly bring the resulting commits into the feature branch.

The initial account-screen assignment is complete. The owner next assigned email verification on 2026-12-08; the same frontend chat/worktree may now edit `frontend/**` and results in `docs/handoffs/frontend-email-verification.md` under `docs/api/email-verification.md`. Integration owns all backend/schema/contract/SMTP setup and publication. No additional chat or branch is authorized by this continuation.

After the owner reported successful real signup, the next scoped continuation is visible signup password requirements. The same frontend chat may edit `frontend/**` and results in `docs/handoffs/frontend-passwords.md` under the updated account contract. Integration owns all backend/shared files, live preview lifecycle and publication; use the new handoff instead of editing earlier completed results. No additional chat or branch is assigned.

The owner then selected forgot-password email reset. After the password-requirements checkpoint is complete and integrated, the same frontend chat may continue `frontend/**` and results in `docs/handoffs/frontend-password-recovery.md`, following `docs/api/password-recovery.md` and a committed combined baseline supplied by integration. Integration owns the reset backend/schema/shared contracts and tests. No extra chat/branch or automated owner password change is authorized.

On 2026-12-08 the owner next chose private applicant profiles and requested coordinated parallel work. The same frontend chat may now edit `frontend/**` and results in `docs/handoffs/frontend-applicant-profile.md`, following `docs/api/applicant-profile.md` and integration's committed baseline. Integration owns the new backend `profiles` app/schema/owner permissions, shared files, live service lifecycle and publication. All fields are optional/private; no CV/upload/AI/public profile or additional chat/branch is assigned.

When the foundation and environment are ready:

The owner authorized private PDF CV upload/download/replace/delete with parallel work on 2026-12-09. The same frontend chat may edit `frontend/**` and results in `docs/handoffs/frontend-private-cv.md` following `docs/api/private-cv.md` and integration's committed baseline. Integration owns CV backend/schema/storage/cleanup/API/shared docs/lifecycle/publication. Use synthetic PDFs; no extraction/AI/public URLs/new chat/branch is assigned. The earlier profile-only exclusion of uploads does not apply to this newly assigned slice.

1. Establish a committed baseline and shared API contracts before splitting dependent work.
2. Give each feature chat a separate local Git worktree and feature branch from an agreed baseline. Do not run concurrent editing chats in the same checkout.
3. Record the task's goal, allowed files, excluded/shared files, contract version, branch, baseline commit, checks, and acceptance criteria in a task handoff under `docs/`.
4. Assign explicit ownership. Shared architecture, schemas/migrations, API contracts, dependency locks, infrastructure, and workflow changes require coordination through the integration chat before editing.
5. Give concurrently running stacks unique ports, Compose project names, database instances/volumes, and private test storage as needed. Never share a mutable test database between chats.
6. Worktrees isolate source files; they are not security sandboxes and do not isolate services automatically. Ignored files and dependencies may need separate setup. Never copy real secrets into handoffs.
7. Commit each chat's task-specific results, checks, and limitations in its handoff. Avoid concurrent edits to the same progress file; the integration chat owns `docs/progress.md` during parallel work.
8. Review and integrate one branch at a time, run relevant checks against the combined result, and update progress. Bring shared document/contract updates into other branches explicitly; worktree files do not synchronize live.

New chats should use checked-in instructions and handoffs rather than assume access to other chats' conversation history. Local Git/worktrees do not require a GitHub repository. The owner can approve GitHub publication separately.
