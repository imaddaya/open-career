# Project progress

## Current state

- Phase: the local account frontend/backend slice passed independent checks and combined live smoke checks on 2026-12-08. The integration chat is saving the reviewed frontend plus updated viewing instructions on main. CVs, jobs, AI, recruiter features and public account launch remain deferred.
- Repository location: owner's local `open-career` folder on Windows.
- Local Git is initialized on `main`; `origin` points to `https://github.com/imaddaya/open-career.git`. Use `git log -1` for the latest local snapshot and compare it with `origin/main` after a push.
- The owner created public repository `imaddaya/open-career` and authorized the initial reviewed-history push. Future publication changes/pushes still need the corresponding authorization. A public source repository is not an application deployment.
- The first frontend chat, `Open Career frontend accounts`, was created on 2026-12-08 under the same Codex project, with a separate managed local checkout. Its worktree/branch and ownership are defined in `handoffs/frontend-accounts.md`. Integration verifies/synchronizes the assignment before starting implementation; the earlier manual checkout is inactive.
- Backend baseline checks are complete; future architecture/features require their own agreed scope and approval.
- Project images are downloaded/built; private ignored `.env` and `.env.auth-integration` exist. The original development stack remains stopped. The frontend plus separate integration backend/database are intentionally running on loopback ports 3100/8100 for the owner's manual preview; stop only those named project services when the preview ends.
- The backend foundation checks completed and the owner approved its local implementation commit on 2026-12-06. Read Git for the latest recorded commit and clean/dirty state. Old-project Docker resources were not modified or reused.

## Completed: read-only setup check (2026-12-04)

| Check | Actual result |
| --- | --- |
| Folder | `C:\Users\HP\Desktop\projects\open-career` existed and was empty; no `AGENTS.md` |
| Git | `git --version`: 2.55.0.windows.3 |
| Git repository/remote | `git status --short --branch` and `git remote -v` failed because the folder was not a Git repository |
| GitHub CLI | `gh --version` and `gh auth status` could not run: command not found |
| GitHub connector identity | Authenticated login returned `imaddaya`; this does not prove local Git authentication |
| Intended GitHub repository | Connector metadata request returned 404; owner later confirmed the repository had not been created |
| Python | `python --version` and `py --list` could not run: commands not found in the shell; no machine-wide absence claim |
| Node.js/npm | `node --version`: v24.21.0; `npm --version`: 11.19.0 |
| Storage | C: approximately 72.03 GiB free of 475.77 GiB at the time of the check |

No project files were modified in that step. No installations, commits, or application tests occurred.

## Completed: stack documentation review (2026-12-04)

- Read official Next.js, Django, Django REST Framework, Docker, Python, PostgreSQL, Ollama, and Celery documentation.
- Next.js's documented Node minimum is met by the observed Node version.
- Proposed Python 3.13/Django 5.2 LTS/REST Framework combination has documented compatibility.
- PostgreSQL/full-text search remains the database/search direction.
- Proposed local Linux containers for application/database; evaluate standalone local Windows Ollama later.
- Celery has no official native Windows support; defer it and RabbitMQ until needed and use a Linux container for the worker.
- No local runtime compatibility, application tests, model benchmarks, Windows/WSL/Docker prerequisites, or GPU driver checks ran.
- Sources and unresolved decisions are recorded in `architecture.md`.

## Foundation files (2026-12-05)

Approved scope: create and inspect these six local text files only:

- `README.md`
- `AGENTS.md`
- `docs/requirements.md`
- `docs/architecture.md`
- `docs/progress.md`
- `.gitignore`

The files record the product brief, provisional architecture, approval/local-only rules, meaningful-commit policy, and future worktree coordination. No application directories or services are created.

Verification completed:

- Read back all six files; confirmed exactly six nonempty files exist and no `.git` directory was created.
- Checked all five relative Markdown links; all resolve to existing files. External documentation links were carried over from the prior review, not re-fetched in this step.
- Used `rg` and manual review to check coverage of the brief, including source reuse, salary provenance, locations/timezones, CV versions, human review, consent, privacy, evaluations, and worktree isolation.
- Inspected ignore patterns for secrets, private data, models, dependencies, caches, and build outputs, including example environment-file exceptions. Actual Git ignore matching is deferred until Git initialization is approved.
- No application tests, builds, environment checks, or AI evaluations ran: application/tooling setup does not exist yet.

No installation, model download, Git initialization, commit, repository creation, push, deployment, or real external message/email is included in this approval.

## Completed: commit message convention (2026-12-05)

- Owner approved one commit title format: `filename: Past-tense verb + what changed`.
- Added the convention and examples to `AGENTS.md` for all coding chats. Multi-file changes use the main file's name and summarize the full change.
- Proposed first commit title: `README.md: Added project foundation and supporting documentation`.
- Verification: read back the updated instruction and progress sections and checked the title and examples for consistency. No application tests apply to this documentation-only change.
- Approval covers these two documentation updates only. Git initialization, committing, and pushing remain pending approval.

## Local Git and foundation commit (2026-12-05)

- Owner approved initialization on `main`, author/ignore checks, README/progress updates, staging/review of the six foundation files, and the first local commit.
- `git init -b main` succeeded. Existing Git author name/email were present; no identity settings were changed. `git remote -v` returned no configured remote.
- Checked ignore behavior using hypothetical paths, without creating private/sample files: all 11 private/dependency/generated paths were ignored; all 11 source/example/lockfile/migration paths remained eligible for tracking.
- The first ignore check used PowerShell's text pipeline with `--stdin` and failed because carriage returns became part of the supplied paths. Re-ran with direct path arguments: both expected-ignore and expected-track checks passed. No ignore-rule change was needed.
- Updated README and this progress note to reflect local Git setup. Only the six approved foundation files are intended for this commit.
- Initial staging was blocked by sandbox write permission on `.git/index.lock`. Retried with approved elevated permission and staging succeeded. Git warned that its existing line-ending settings may convert working-copy LF to CRLF; no Git settings were changed.
- Approved commit title: `README.md: Added project foundation and supporting documentation`.
- Reviewed the staged contents and confirmed exactly the six approved files are included. `git diff --cached --check` passed. After committing, inspect `git log -1` and `git status`; report the final identifier and verification result in chat rather than recording this commit's own hash inside itself.
- Application tests/builds remain unavailable at this documentation-only stage. No installation, download, GitHub creation, push, deployment, or external message is part of this step.

## Completed: first local foundation commit

- Commit: `d6301a9` on `main`, `README.md: Added project foundation and supporting documentation`.
- Confirmed six files committed and a clean working tree after the commit. No remote or push.

## Completed: local prerequisite check (2026-12-05)

- Owner approved a read-only Windows/hardware, WSL, Docker/Compose, GPU, and disk-space check.
- Windows 11 Home, 64-bit, build 26300; Intel Core i5-13420H; approximately 16 GB physical RAM.
- Available RAM at inspection: approximately 4.55 GiB. C: free space: 74.43 GiB of 475.77 GiB. These were observed before Docker startup.
- WSL 2.7.11.0 installed; Ubuntu and Docker Desktop registered as WSL 2 distributions and stopped at inspection.
- Docker client 29.8.0 and Compose 5.5.1 already installed.
- NVIDIA RTX 3050 6GB Laptop GPU, 6144 MiB VRAM; driver 610.91.
- Initial CIM and WSL-distribution checks failed under sandbox access restrictions; approved outside-sandbox retry succeeded.
- Hypervisor detected, but CPU virtualization flags returned false. These flags did not establish whether a container engine could run; engine access was checked separately next.
- No installations, settings changes, or file edits occurred in that read-only step.

## Completed: Docker startup and engine check (2026-12-05)

- Owner approved starting installed Docker Desktop, running `docker version` and `docker info`, updating only `docs/architecture.md` and this file, and committing as `architecture.md: Updated local environment prerequisites`.
- Started the existing Docker Desktop application. It remains running after this step; no project services were started.
- Initial Docker queries failed because sandbox access to the local named pipe was denied. Approved outside-sandbox retry passed for both commands.
- Server: Docker Desktop 4.91.0, Engine 29.8.0, Linux/amd64, WSL 2 kernel. Engine reports 12 CPUs and 7.575 GiB memory; this does not measure project memory consumption.
- Engine inventory at inspection: 9 existing images, 4 stopped containers, 0 running containers. No image pulls, project builds, container runs, removals, or application/GPU tests were performed.
- Updated architecture with observed prerequisites and outstanding execution/resource checks. Read back the two-document diff; `git diff --check` passed. Staged checks and the final commit identifier/Git status are verified and reported in chat as part of this step.
- No installations, settings changes, GitHub creation, pushes, or deployments occurred.

## Completed: environment documentation commit

- Commit `ae7e649`: `architecture.md: Updated local environment prerequisites`.
- Both approved documents committed; staged whitespace checks passed and the working tree was clean afterward. Nothing pushed.

## Completed: read-only image and dependency review (2026-12-05)

- Owner approved local image inventory/metadata checks and official version research, without edits or downloads.
- `docker image ls` found 9 existing images, including PostgreSQL 15/17 and old application images. The cached `postgres:17` metadata reports 17.10. No standalone Python image was listed.
- Official sources confirmed the scaffold inputs: Python 3.13.18 slim-trixie, Django 5.2.20 LTS, REST Framework 3.18.3, Psycopg 3.3.9, and PostgreSQL 17.12-trixie. See architecture for source links and limitations.
- No images were pulled or run. No files or Git state changed in that read-only step.
- Owner subsequently directed us to leave old-project images, containers, and data alone and not use them for this project.

## Backend foundation files (2026-12-06)

- Owner approved creating Django configuration, health views/tests, backend Dockerfile/dependency inputs/build-context exclusions, project-specific Compose configuration, blank `.env.example`, and updates to README, AGENTS, architecture, and this progress file.
- Explicitly excluded downloads, installations, private secret files, image builds, service startup, commits, pushes, and changes to old projects.
- Wrote backend liveness/readiness endpoints, default authenticated-only REST permissions, console email settings, and eight health/permission test methods. No business/account models or migrations were introduced.
- Compose defines only project-owned backend/database resources. Backend port is loopback-only; no database host port; no external volumes or fixed container names. Image pulls are disabled by default. Runtime execution and actual limits are untested.
- Ran Compose configuration with blank example credentials: it rejected missing required secrets, as expected. Re-ran with temporary synthetic process environment values: parsing and assertions for service scope, build context, project name, ports, volume isolation, and pull policy passed. Values were discarded; no `.env` was created.
- Read back all 14 new files and the four edited documents' diffs. `git diff --check` passed for tracked edits; separate checks found no trailing whitespace or missing final newlines in new files. All 11 local Markdown links resolve. Confirmed `.env` is ignored, example/build inputs remain eligible for tracking, and no runtime `.env` exists. Git emitted its existing LF-to-CRLF working-copy notices; no line-ending settings were changed.
- No unexpected check failures. Compose rejection of blank secrets was an intentional failure-case check. No Django tests, Python syntax compilation, image builds, or database connectivity tests have run because the project runtime/dependencies are not available. Files remain uncommitted as approved.

## Completed: download/build/runtime verification (2026-12-06)

- Metadata-only review estimated 41.06 MiB for the Python image, 159.58 MiB for PostgreSQL, and 12.81 MiB across six target Python wheels (approximately 214 MiB total transfer, before protocol overhead). Initial 1-2 GB disk use was a planning allowance, not a measurement. Sandbox DNS blocked the first metadata calls; the approved outside-sandbox retry succeeded.
- Owner approved private local configuration, digest/hash pinning, selected image/package downloads, building, Django checks/eight tests, real database success/failure checks, stopping project services afterward, and updating files/notes. No commit or push was approved.
- Generated fresh private credentials in ignored root `.env` without displaying them or overwriting existing files. `.env.example` stays blank.
- Added `backend/requirements.lock` for CPython 3.13/Linux x86_64 with exact runtime dependency closure and SHA-256 wheel hashes from PyPI. Container installation uses binary-only, hash-checked wheels. Updated Dockerfile/Compose with reviewed platform image digests and allowed the lock file through the build context whitelist.
- Lock format check passed: six exact versions with 64-character SHA-256 hashes. Binary-only, `--require-hashes` installation succeeded for the complete runtime closure. `pip check` reported no broken requirements.
- Preflight found no existing Open Career project containers/volumes/networks. Baseline old containers `7b9b3897f29d`, `21d6cc4dbb02`, `e3990187eb21`, and `6d3f2f945e05` were stopped. They are not part of this execution.
- Both digest-pinned official image downloads succeeded. The backend image built successfully; no packages were installed globally on Windows.
- `python manage.py check` passed. The first eight-test run passed each test method but failed in Django class teardown (`AttributeError: 'function' object has no attribute 'wrapped'`) because method-level mocking disturbed Django's database connection proxy. Replaced the view's connection reference with a mock, preserving Django's wrapper; the rerun passed all eight tests and cleanup. Refreshed the backend image after that correction.
- A first combined shell runtime-check command exited 1 with no diagnostics. Inspected only project status/logs and reran the assertions individually; the cause of that command failure was not established. The individual live checks below all passed.
- With PostgreSQL available, liveness/readiness each returned HTTP 200 with only the expected status field and `no-store`. After stopping only the project database, liveness remained 200 and readiness returned 503/unavailable without connection details. Database restart restored readiness to 200; PostgreSQL cluster identity was unchanged across restart.
- Backend runtime inspection confirmed user `app`, read-only root, all capabilities dropped, and 768 MiB memory limit. One idle sample measured backend 86.28 MiB and database 21.8 MiB; these are not workload benchmarks or host-overhead measurements.
- Logical image sizes: Python 176,143,134 bytes, PostgreSQL 665,172,756 bytes, backend 261,229,879 bytes. They share layers; summing them would overstate unique image storage. C: free space afterward was 71.68 GiB; other host activity also affects disk readings.
- Stopped both project services; final inspection showed exit code 0 and no running Open Career containers. Project storage/network/stopped containers remain for future approved work. All four baseline old containers remained stopped. No old data or images were pruned, retagged, or reused as application environments.
- Django reported 15 unapplied auth/contenttypes/session migrations; these were intentionally not applied before the user-model decision. Package installation emitted the usual in-image root-install notice; `pip check` also warned that its read-only user cache was disabled, then passed. No host-level package installation or elevated runtime backend user was introduced.
- Updated README, AGENTS, architecture, dependency/build files, corrected tests, and this progress log. Private credential values were never printed and remain ignored. No commit, push, deployment, real-user data, email delivery, or AI-model execution occurred.
- Final file checks passed: tracked diff whitespace, all 15 new files' whitespace/final newlines, and all 12 local document links. Private `.env` is ignored and untracked. No application code changed after the successful runtime checks; only documentation was finalized.

## Backend foundation commit approval and reporting convention (2026-12-06)

- Owner approved the local commit `compose.yaml: Added isolated backend and database foundation`, with review/staging of the 19 source/config/lock/documentation files, excluding private `.env`.
- Added the owner's reporting convention to `AGENTS.md`: all explanations in concise bullets; each check states passed/not passed/not run, whether the result is acceptable, and the fix/next action if needed. Expected failure-case assertions are reported as passed when the expected behavior occurs.
- Runtime checks are not repeated for these documentation-only reporting/status changes. The previously verified application code and runtime inputs are unchanged.
- Staged review passed: exactly 19 approved files, clean whitespace, no generated credential values in staged content, ignored `.env` excluded, and no unstaged edits. These results are acceptable for the approved local commit. Verify the resulting identifier and clean Git state afterward and report them in chat. No service startup, downloads, remote changes, or push are included.

## Account planning and implementation scope

The owner accepted one personal identity independent of employment, then directed us to focus on the basic applicant account and explicitly start implementation. Company hiring memberships remain future work. The implemented account API contract is in `api/accounts.md`; do not build recruiter features merely because future role separation was discussed. Feature chats/worktrees still require agreed task scopes and approval for setup. GitHub creation and pushing still require separate approval.

## Workflow update and account planning (2026-12-06)

- Backend foundation commit completed: `43c0b4a`, `compose.yaml: Added isolated backend and database foundation`. Confirmed 19 files committed, clean Git state, and private `.env` excluded; no push.
- Owner authorized clearly necessary work without repeated approval and approved continuing account/role/API planning. That planning task remains discussion-only; no model, migration, or runtime changes are included.
- Updated AGENTS and the requirements workflow reference to remove the old per-step approval rule. Necessary routine local inspections/edits/checks/fixes/notes/coherent commits can proceed; unresolved choices, costs, publication/pushes, destructive actions, substantial host changes, and remote runtimes retain the stated approval boundaries. System permission prompts still apply.
- Reviewed official Django custom-user guidance and REST Framework authentication/permission documentation for planning. A custom user must be introduced before initial migrations; authentication alone does not enforce record ownership or company membership.
- Requested the owner's preference on whether one login can act as both applicant and recruiter. The recommended plan separates company membership/permissions from applicant ownership and does not equate Django staff access with a recruiter role. No product schema is finalized from this question alone.
- Documentation checks and the workflow-only local commit are performed as necessary work under the updated instruction. Account/database changes and feature-chat creation have not started.
- Checks: documentation whitespace and review passed; obsolete per-step approval wording was removed from active instructions. Acceptable for a workflow-only change. Runtime tests are not rerun because application code/configuration is unchanged.

## Later coordination

Keep this chat as the proposed setup/integration chat. After a tested baseline, prepare specific task handoffs and API contracts, then introduce separate local worktrees and feature branches for approved chats. Integrate one branch at a time; use meaningful verified commits rather than inflated counts.

During parallel work the integration chat owns this progress file. Feature chats update their own task handoffs. Shared instructions and contract changes must be brought into other branches explicitly.

## Completed: basic personal account backend (2026-12-06)

- Workflow policy checkpoint: `90286a4`, `AGENTS.md: Updated approval rules for required work`. Local instructions were saved with a clean working tree; no push.
- Owner's latest instruction authorized implementation of the basic applicant account, replacing the earlier discussion-only scope for this slice. Email/password login was used as proposed; no employer/company permissions or frontend screens were added.
- Initial database checks were NOT PASSED while the Docker engine was stopped/starting. Started the already installed Docker Desktop app; retry PASSED. Inspected only Open Career's database public schema and confirmed it contained no tables before initial custom-user migrations. No host installs or resets were needed.
- Added `accounts.User`, email normalization/case-insensitive database uniqueness, Django password hashing/validation, and a server-controlled unverified-email flag. Public input cannot set privileges, verification, user IDs, or groups.
- Added CSRF bootstrap, registration, session sign-in/sign-out, and authenticated current-account endpoints under `/api/v1/`. Anonymous mutations also require CSRF, sign-in returns a rotated token, all responses are uncached, and `/me/` cannot select another user's data. Registration does not automatically sign in.
- Generated the initial account migration through Django's dry-run preview because the source bind mount is read-only, copied the generated operation into source, and verified model/migration consistency. Deliberate migrations initialized only Open Career's account/auth/contenttypes/session tables; no fake migrations, destructive resets, or admin users were used.
- Django system check — PASSED. Acceptable: no configuration/model errors.
- Migration drift check — PASSED. Acceptable: no missing model changes.
- Full suite — PASSED, 33/33 (25 account/model plus 8 health). Acceptable: PostgreSQL-backed cases cover duplicate constraints, invalid inputs/passwords, privilege injection, CSRF and foreign origins, invalid/inactive sign-in, token rotation, session invalidation, and two-user isolation. The disposable test database was removed by the runner.
- Backend image rebuild/migration application — PASSED. Acceptable: account/migration modules are included by the expanded build-context whitelist; existing locked dependency layers were reused. No new packages were introduced.
- Live HTTP checks — PASSED. Acceptable: two synthetic users exercised registration, actual default PBKDF2 password storage, invalid/valid sign-in, CSRF rejection, own-account access, separation, and sign-out. Only those test-created user records were removed; no real applicant data was used.
- Shutdown — PASSED. Acceptable: both Open Career services were stopped after live checks. Existing Docker projects were not used, stopped, deleted, or pruned by this work.
- Added `docs/api/accounts.md` for frontend integration and updated README, shared instructions, requirements, architecture, and this log. Product limitations are explicit: no email verification/recovery, durable abuse controls, company permissions, CV profiles, or frontend UI yet. Public registration is not ready to expose.
- Source/documentation checks — PASSED: reviewed code/contract, all 18 changed/new files have clean whitespace/final newlines, all 15 local Markdown links resolve, and generated private credentials are excluded. Acceptable for the necessary local commit. Application checks were not repeated for documentation-only edits. No paid API, external email, deployment, GitHub creation, or push is included.
- Local commit title: `models.py: Added personal accounts and session authentication`. The resulting identifier and clean Git state are verified and reported in chat; no self-referential commit hash is embedded here.

## Next product slice: not started

Build local applicant registration/sign-in/account screens against `api/accounts.md`. This can become the first separate frontend feature chat once its task handoff, file ownership, worktree, and environment/port allocation are prepared and setup is approved. Account API/settings/migrations remain integration-owned until explicitly reassigned. Complete email ownership/recovery/abuse controls before public account launch.

The owner subsequently approved this frontend setup. The current assignment and acceptance criteria are in [the frontend handoff](handoffs/frontend-accounts.md); the earlier paragraph describes the pre-approval state.

## GitHub publication and local viewing guide (2026-12-06)

- Personal-account implementation commit: `9a168e2`, `models.py: Added personal accounts and session authentication`; verified 18 files committed, clean working tree, and ignored/untracked private `.env`.
- Owner explicitly requested GitHub publication. Connector identity returned `imaddaya`; repository creation is not supported by that connector. Browser control was stopped by unsupported URL-policy enforcement in the current Windows Firefox browser, so no automated browser creation occurred.
- Owner created the empty public repository manually. Connector metadata then verified owner/name, public visibility, and push permissions. Added the verified clone URL as local `origin`; `git ls-remote --heads origin` passed with no branches, so no remote history needs overwriting.
- Publication review — PASSED for the original five commits: historical trees/content contained no generated private credentials, private/runtime paths, or matched private-key/token patterns. This is a targeted review, not a guarantee against every possible sensitive string. Known synthetic test passwords are intentional fixtures, not real credentials.
- Added `docs/local-preview.md` with installed VS Code folder-opening/code locations and existing backend start/stop/JSON inspection instructions. The frontend is explicitly not built. Updated README/source URL and its outdated per-step approval wording.
- Necessary local documentation checkpoint: `README.md: Added GitHub and local preview instructions`. The owner-authorized first push follows review of these files and excludes `.env`. Final push status, remote/local commit equality, and clean Git state are verified and reported in chat; inspect GitHub/origin for the resulting published commit.
- Runtime tests are NOT RUN again for these documentation/remote-configuration changes. Acceptable: no application code, dependencies, schema, or runtime configuration changed; the last 33-test/live checks remain the relevant verified baseline. No services or external email are started and no software is installed.

## First frontend chat preparation (2026-12-06)

- Confirmed publication checkpoint `6747c12` and clean local `main` tracking `origin/main`; one existing worktree, no frontend directory or task handoffs. The published six-commit baseline is unchanged by this preparation until the new local checkpoint.
- Owner accepted the proposed first frontend split and requested notification when another chat is needed. This authorizes its assigned branch/worktree setup, not automatically creating a chat or starting unrelated features.
- Added `handoffs/frontend-accounts.md` with the application baseline, exact account contract blob, allowed/excluded files, screens, session/CSRF behavior, test expectations, and result reporting. Updated AGENTS to enable only this controlled split and make the frontend handoff the feature chat's progress record.
- Frontend owns `frontend/**` and its handoff. This integration chat owns all shared/backend/infrastructure files and this progress log. No additional feature tasks are assigned.
- Allocated frontend project `open-career-frontend`/loopback port 3100 and separate integration project `open-career-auth-integration`/backend port 8100. The port inventory found no listeners on those two ports at inspection; recheck at startup. Names are reserved, not running services. Separate integration database and same-origin forwarding remain integration-owned work, with mock-first frontend development allowed meanwhile.
- Preparation changes are documentation only. No host packages, dependencies, images, secrets, services, migrations, CI, paid services, remote runtime, or extra agents/chats are started. The existing private `.env` is not copied into the new checkout.
- Review documentation whitespace/links, staged filenames, secret exclusion, and the worktree's branch/baseline before reporting readiness. Runtime/frontend checks are NOT RUN; acceptable for preparation only. The resulting local documentation commit, checkout creation and clean Git checks are reported in chat. No push is included.

## Visible frontend chat and direct coordination (2026-12-08)

- Owner explicitly authorized integration to send instructions to the assigned frontend chat and requested its creation in Codex so both chats are accessible. Local Codex history listed only this integration chat; no saved frontend chat was found to reuse.
- Created `Open Career frontend accounts`, ID `01a25624-887f-7c63-a1d9-04ec22b96456`, in the existing `open-career` project on host `local`. Codex provisioned `C:\Users\HP\.codex\worktrees\6bd3\open-career` at `65bca81`, initially detached. The first prompt explicitly permits read-only setup checks only.
- Updated the handoff to the actual managed checkout and recorded coordination authority in AGENTS. The earlier manual checkout is preserved inactive; integration verifies clean states before detaching it and reattaching the same `codex/frontend-accounts` branch in the managed checkout. Main remains this chat's branch.
- Commit/review this documentation checkpoint, then fast-forward only the frontend branch to it and send the scoped implementation prompt. Frontend continues mock-first while live API forwarding/backend integration remain pending here.
- No code, dependency/image download, service, private credential copy, migration, push, paid service, or remote runtime is included in chat setup. Documentation, worktree/contract checks and actual dispatch status are verified/reported in chat; frontend/runtime checks are NOT RUN and remain required at implementation/integration stages.

## Parallel local account connection (2026-12-08)

- Owner asked to proceed with useful independent work while the frontend chat builds. Inspected its current progress: account client/screens are in place and styling/tests are being added; forwarding remains unconfigured. Sent the planned isolated connection details without touching frontend-owned files or its handoff results.
- Added `config/integration_settings.py`, an integration Compose override, blank `.env.auth-integration.example`, and `integration/accounts-local.md`. The original settings/Compose defaults remain intact. A dedicated API bridge/internal DB network, separate database volume, exact loopback port 8100 and origin 3100, and separate cookie names keep this runtime distinct from the original development stack.
- Added four behavior tests for the accepted origin plus token, mandatory CSRF even for trusted origins, rejection of other origins/ports with a valid token, and rejection of unlisted backend hosts. Updated the existing session tests to read the configured cookie name so they can exercise both local settings modes.
- Static configuration checks PASSED: blank credentials rejected deliberately; synthetic process values accepted; exact project/service scope, loopback port replacement, private networks/DB separation and separate volume verified. Values were discarded. Fresh private credentials were generated only in ignored `.env.auth-integration`; an initial secret-entry formatting check failed, was corrected immediately, and the format/runtime Compose rerun passed without revealing values.
- Initial Docker API access was NOT PASSED under the sandbox; approved read-only retry PASSED. Engine is available, port 8100 was unoccupied, no containers were running, and no integration database volume existed before startup. Old projects remain untouched.
- Backend build/runtime/test results, database initialization, live backend checks and shutdown are recorded below after execution. Frontend forwarding/browser checks remain NOT RUN until the frontend is ready; mocked UI checks alone cannot establish combined account behavior.
- The first host live check was NOT PASSED (connection refused): backend readiness inside its container returned 200, but Docker did not publish port 8100 when every attached network was internal. Replaced the API allocation with a regular project-owned `frontend-api` bridge while retaining the internal DB network and loopback-only host binding. The unused initial internal API network is preserved; no cleanup/delete is needed. Revalidate config and actual host mapping before reporting this check passed.
- Backend build PASSED using cached dependency layers; only source was rebuilt, with no new backend dependency or image payload download. Django system checks and migration drift PASSED. Full tests PASSED 37/37 under `config.integration_settings` and 37/37 under original `config.settings`, both against the isolated integration PostgreSQL instance; disposable test databases were removed. This covers four new origin/host/cookie-boundary tests plus the existing 33 account/model/health tests.
- Verified the new real integration schema was empty, then deliberately applied the existing initial migrations; no reset, fake migration, old volume access or seed users. Corrected bridge recreation preserved the new integration database.
- Live backend rerun PASSED: readiness 200, separate CSRF cookie, valid exact-origin logout 204, intentional 403 responses for missing token, wrong origin/port, and anonymous private-account access. The missing-token probe initially reused PowerShell WebSession's retained X-CSRFToken header; removed that retained header and reran successfully. No application bypass was needed and no real/synthetic user records were created by these HTTP probes.
- Actual port mapping PASSED (`127.0.0.1:8100` only). Runtime network inspection PASSED: backend on DB plus API networks, DB on internal network only. An idle sample measured backend 90.37 MiB / 768 MiB and DB 81.3 MiB / 512 MiB; these are not workload/host-overhead benchmarks. Both integration services stopped successfully after verification; resources/data remain for the later coordinated browser checks.
- Documentation whitespace/new-file checks and 26 relative links PASSED before final notes. Review/stage only the eight intended code/config/test/example/document files and scan for private generated values before the necessary coherent local commit. Report the commit and final checks in chat; do not push. Forward the committed connection guide/network details to the frontend chat without modifying its owned files.

## Safe local work preference reinforced (2026-12-08)

- Integration setup committed as `373e9b7`; working tree was clean. Sent the committed guide, corrected network name, verification results and coordinated update instructions directly to the active frontend chat.
- Owner instructed both chats to proceed without permission questions for work that does not harm the laptop. Saved the safe-local-work preference in AGENTS and the requirements reference, and corrected outdated architecture text that still required separate approval for every necessary isolated download/build.
- Routine assigned local edits, checks/fixes, isolated dependencies/builds, project service lifecycle, documentation and reviewed local commits proceed after brief material-effect notices. Required tool/sandbox prompts cannot be bypassed. Existing explicit limits for costs, publication, destructive/substantial host changes, remote runtime and external contact remain in force; no new feature scope is inferred.
- This checkpoint changes documentation only. Review whitespace/staged filenames and propagate the policy to the frontend chat; report the local commit and clean status in chat. Runtime tests are NOT RUN again, acceptable because application/configuration/dependencies are unchanged.

## First real website preview and account integration (2026-12-08)

- Owner requested numbered steps, starting with review/integration and a website/backend preview they can test personally. Saved the numbered-results preference in AGENTS; no data/AI feature or additional chat is started.
- Reviewed frontend delivery `4e5b57f`: local UI commit `aa6b6ff`, forwarding commit `82290c5`, coordinated shared merges and handoff notes. Only frontend files and its handoff differ from main; backend/infra/shared baseline matches. Incoming whitespace, ownership and known-private-credential scan PASSED. No push was requested or performed.
- Independent frontend evidence from its completed chat: 32/32 tests, TypeScript, lint, production/default/forwarding builds and Compose configuration PASSED. Backend baseline remains 37/37 tests under each settings mode. No unnecessary repeat build/test/download was run during preview preparation; the actual delivered source and runtime were checked together below.
- Current preflight PASSED: both checkouts clean, ports 3100/8100 free, Docker available, about 5.6 GiB host available physical RAM at inspection. Started only the separate integration backend/database and frontend with its optional forwarding override. No additional downloads. Initial localhost shell probe was blocked by the sandbox; approved retry returned website/forwarded-CSRF HTTP 200.
- Real IAB browser checks PASSED: registration of an explicitly synthetic account, confirmation followed by separate sign-in, incorrect-password error, valid sign-in and returned account fields/unverified state, refresh/session restoration, sign-out, then refresh remaining signed out. Basic keyboard focus from first-name to last-name and desktop/390x844 mobile login/registration inspections PASSED with no observed horizontal overflow. This is a smoke inspection, not a full accessibility audit. Reset the temporary viewport and left the signed-out website tab as a visible deliverable.
- Through actual Next.js forwarding, two distinct real HTTP cookie jars PASSED registration without automatic login, invalid/valid credentials, own-account isolation despite a foreign user_id, token rotation, expected old-token/missing-token/wrong-origin 403 responses, multiple Set-Cookie forwarding, no-store, logout 204/session invalidation and the other account remaining authenticated. The probe deleted only its two UUID-named synthetic users, then the exact signed-out browser fixture (ID plus email/name); all three fixture cleanups PASSED. No real applicant data or external email was used.
- Requested the frontend chat to record integration-reported acceptance in its own handoff. Root integration uses the reviewed delivered code; additional handoff-only notes can be brought in after its scoped commit. Main viewing/API/requirements notes are updated here to remove stale claims that no frontend exists and explain local commits versus GitHub publication.
- Stage/review the incoming frontend and necessary shared documentation as one local merge commit using the required filename/past-tense title; verify source equality, links, secret exclusion and clean Git afterward. The running preview intentionally stays available for the owner's manual test. No production launch, full accessibility/load audit, verification/recovery, abuse controls, CVs/jobs/AI, paid service or push is included.
- Integration commit completed: `dd12b87`, `account-screen.tsx: Integrated tested personal account frontend` (32 reviewed source/config/test/document files). The frontend tree matches the live-tested delivery exactly; staged whitespace, 35 local links and known-private-secret exclusion passed. Main was clean afterward. The frontend chat subsequently delivered documentation-only acceptance report `754b49c`; integrate it with this progress note and verify the resulting local commit. No application tests/builds are rerun for those final notes because runtime source/configuration is unchanged. Owner manual feedback remains pending; services stay running for that test and nothing has been pushed.

## Milestone publication and verification task authorization (2026-12-08)

- Final frontend acceptance integration completed as `e995928`. Owner now explicitly requests committing and pushing meaningful tested tasks to the existing public GitHub repository without asking each time. Saved this standing integration-owned publication rule in AGENTS and source-host references. Required tool permissions and other cost/deployment/destructive boundaries remain.
- Publish the completed account frontend/backend milestone and this documentation checkpoint after a targeted unpublished-history/private-value review. Verify remote/local equality and report the published identifier in chat. No application tests are rerun for the publication-policy-only changes; the tested source is unchanged.
- Owner additionally authorized mandatory signup email verification: emailed code must be entered within 30 minutes, with expired/replaced-code rejection and corresponding frontend changes. Optional sign-in email behavior and the real email delivery provider require clarification; questions have been sent while independent review/publication proceeds. No provider credentials, paid service or real email delivery is configured by this policy checkpoint.

## Email verification contract and parallel assignment (2026-12-08)

- Publication PASSED: reviewed main through `21e9f13` pushed to the existing public repository; remote/local commit equality verified. The frontend is now visible on GitHub. No application deployment occurred.
- Owner clarified that emailed login codes must be user-enableable/disableable, and asked for SMTP setup steps while implementation continues. Explained SMTP/provider distinction and provided dedicated Gmail + 2-Step Verification/App Password steps for a prototype without requiring a paid domain. Credentials must be entered only in ignored local config; no external delivery is enabled yet.
- Added `api/email-verification.md` with pending-signup activation only after proof, 30-minute expiry, one-use/replaced-code rules, durable send/attempt limits, optional login code and password-plus-email-confirmed security preference change, private local outbox/SMTP transport, response/error shapes and frontend requirements. Added a scoped assignment for the existing frontend chat; integration owns backend/schema/shared contracts and publication.
- This checkpoint prepares the implementation contract only. Documentation checks/commit are performed before dispatch; backend/frontend behavior tests remain NOT RUN for the new flow until implementation. Original tested preview is paused for coordinated changes afterward. No new dependencies, paid service, remote runtime or real email sent by this contract step.

## Email-code backend implementation (2026-12-08)

- Contract/assignment checkpoint `93190d2` saved and delivered to the existing frontend chat. Root paused only the frontend and integration backend preview for API changes; integration database remains intact. No new chat, branch or dependency is introduced.
- Added temporary EmailChallenge and durable keyed AuthRateBucket models, a reviewed dry-run-derived migration adding the optional-login flag/tables, strict verification/resend/setting inputs, pending signup activation after proof, login challenge completion, verified-session protection and password-plus-email/session-bound preference changes. Codes/passwords are hashed/keyed; purpose/account, timestamp, reuse/replacement, password-change/deactivation and concurrency boundaries are enforced.
- Added private file email transport backed by a project-owned outbox volume, optional encrypted SMTP settings with timeout/fail-closed validation, blank example and ignored local SMTP file, and count-only-by-default pruning of stale temporary auth records. Owner was told clearly this is the SENDING mailbox and that Google App Passwords, not the normal mailbox password, belong in private config. Actual provider credentials/real mailbox delivery remain pending.
- Initial Django checks and migration consistency PASSED. Initial full integration suite PASSED 54/54; added further end-to-end tests for the 20-attempt cross-resend budget, initial delivery failures still rate-limited, password guessing limits, post-expiry resends, malformed/Unicode/numeric codes. Verification subset PASSED 22/22 and original-settings full suite PASSED 59/59 in the isolated disposable database. Final integration/image/live checks and frontend acceptance remain pending; do not claim real email delivery or publish this task complete yet.
- Final backend image rebuild, system checks and migration drift PASSED. Full integration suite PASSED 60/60, including SMTP startup validation that accepts complete encrypted settings and rejects missing sender/password, invalid sender, missing/both TLS modes and unknown transport without contacting a provider. Existing dependency layers were reused; no new Python package/image payload was downloaded.
- Applied the additive verification migration only to the separate real integration database after snapshotting existing identity/password/status/name/session-timestamp fields in memory. Before/after equality PASSED; no existing users were deleted, activated, marked verified or had passwords changed. New login-code preference defaults enabled. Updated backend started in local-file mode; non-root write access to its private outbox volume PASSED. SMTP credentials/actual mailbox delivery and v2 combined browser tests are still pending.

## Email-code frontend integration and local acceptance (2026-12-08)

- Backend checkpoint `3fc531a` and frontend checkpoint `20f82b2` implement the same v2 contract `93190d2`. Incoming frontend changes are limited to six frontend files and its assigned handoff; dependencies, lock, forwarding and network allocation are unchanged. Merge preserves the backend migration and implementation; review source equality against the tested frontend before the integration commit.
- Frontend independent checks PASSED: 53/53 tests, TypeScript, lint with zero warnings, default production build and optional-forwarding production build. The scoped handoff records exact commands and coverage. Existing cached image/dependency layers were reused, with no new package/image payload download or Windows installation. Full backend integration suite previously PASSED 60/60; original-settings full suite PASSED 59/59 before the last SMTP-startup validation test. No real provider is contacted by these tests.
- Actual HTTP through Next.js forwarding PASSED: pending signup creates no user/session; resend cooldown; replacement ID/code invalidation and single use; deliberate server expiry and resend recovery; login waits for proof; rotated CSRF rejects the old token; password-plus-email/session-bound login-code disable/re-enable; password-only login when disabled; two-account isolation and independent logout; uncached responses and multiple session-cookie forwarding. Only exact synthetic challenge timestamps were adjusted to exercise expiry/cooldown without waiting; no owner records were changed. Two uniquely identified synthetic HTTP users/challenges and eight wholly synthetic email files were removed afterward; durable shared rate records remain for normal retention.
- Actual IAB browser checks PASSED: request signup code, enter the private synthetic message's code, explicit login after signup confirmation, enter the new login code, display verified account and enabled login protection, refresh/session restoration, enter/cancel the security form without changing the preference, logout and refresh remaining signed out. The code screen at 390x844 showed no observed horizontal overflow; Tab from Email code focused Confirm code. This is a basic layout/keyboard smoke check, not a full accessibility audit. Reset viewport and left the signed-out local website as a deliverable. Removed only the exact browser fixture (ID/email/names), its challenge records and two wholly synthetic message files afterward.
- Updated current API/README/preview/architecture/agent guidance to the implemented code flow and private outbox boundary. The existing v1 test evidence remains historical; new signup now always needs code proof. Services intentionally remain available on loopback 3100/8100 for owner preview, with the original development stack and all old-project resources untouched.
- Actual SMTP acceptance and inbox delivery — NOT RUN: private sender fields remain incomplete. Acceptable for publishing this locally tested implementation, but it blocks claiming real mailbox delivery complete. Owner must configure the dedicated sending Gmail/App Password privately, then coordinate explicit SMTP activation and a test to an owner-controlled recipient. SMTP acceptance alone is not inbox receipt. Recovery, public abuse/enumeration/security review, scheduled retention, full accessibility/load checks and production deployment remain outside this milestone.
- Integration verification PASSED: merged frontend source equals the live-tested `20f82b2` tree exactly; the existing isolated frontend image reran all 53 tests successfully; 48 relative documentation links resolve; working/staged whitespace checks passed. Review staged filenames and known private-value exclusion before committing. Integration owns the authorized non-force push to existing origin and must verify/report remote/local equality. No paid service, public application deployment, new chat or external email is introduced.

## Private sender configuration validation (2026-12-08)

- Published milestone `a7d1e7f` verified equal to clean local main. Owner then saved Gmail sender settings and requested validation. Presence/format-only inspection found those values in tracked `.env.smtp.example`, with ignored `.env.smtp` still blank. No credential value was printed, committed or pushed. Transferred only the three sender credential fields into the private file after checking for conflicts and verifying equality, then restored the example to its committed blank baseline. Original configuration check NOT PASSED; corrected-file and baseline-equality reruns PASSED.
- Sender/From equality, Gmail address/App Password format, expected host/port, encrypted mode and continued local-file delivery PASSED. A disposable project backend container loaded the private configuration and authenticated with Gmail over STARTTLS using certificate validation. Gmail connection/authentication PASSED; no email was sent and no running service was switched to SMTP. No dependencies, images, host packages or database records changed.
- Actual message acceptance and inbox receipt remain NOT RUN. Acceptable for validating saved credentials, not for claiming real email delivery. Coordinate explicit activation and one message to an owner-controlled mailbox next. No sender address, password, verification code or provider response containing credentials belongs in this log. Existing application tests are NOT RUN again for this configuration/documentation step; application source is unchanged.

## Approved SMTP activation and one-message test (2026-12-08)

- Private validation notes committed as `46820a8`; owner explicitly approved enabling SMTP and sending one test to the dedicated Gmail sender mailbox, after seeing the recipient description and exact subject/body. Updated only ignored `.env.smtp` delivery mode and recreated the integration backend with both private env files. Backend/database health PASSED; other project services/data were left intact. No credential-bearing configuration was printed.
- Real STARTTLS transport and Gmail acceptance PASSED: Django's configured SMTP backend sent exactly the approved subject `Open Career email delivery test` and body `This is an Open Career email delivery test. No action is required.` to the configured sender mailbox, reporting one accepted message. No retries, extra recipients, verification-code requests or bulk messages were sent. Actual inbox receipt is NOT RUN/unconfirmed pending the owner's Inbox/Spam check; provider acceptance is not proof of receipt.
- Updated the sender/preview/current-flow guides to explain the running SMTP mode and explicit two-env-file restart command. Default commands without `.env.smtp` continue to choose private local-file mode. Existing backend/frontend suites are NOT RUN again, acceptable because no application code/dependency/schema changed; this step checks actual transport/runtime separately. Publishing only credential-free documentation remains authorized.
- Post-activation website HTTP 200 and backend readiness HTTP 200 PASSED. Documentation whitespace, 43 relative links, exact tracked-example baseline equality and pending-history/diff exclusion of known private values PASSED. Only intended Markdown files are included in publication; runtime credentials and owner mailbox identity remain private.

## Owner-confirmed test email receipt (2026-12-08)

- SMTP activation notes published as `ffeccb0`, verified equal to clean local main. Owner confirmed receiving the approved test body in Gmail. Real transport acceptance plus owner-reported inbox receipt PASSED; acceptable evidence for this single transport test, not a guarantee of future delivery or production capacity. No additional email was sent or private mailbox content read by the agent.
- Real signup/login code entry from a mailbox is NOT RUN yet; previous live code-flow checks used private local-file delivery. The next manual acceptance step is signup through the website using a mailbox controlled by the owner, followed by code entry. Do not request passwords or verification codes in chat.
- Current guidance updated to reflect confirmed transport receipt. An initial documentation replacement failed its safety check and was fully restored to the reviewed baseline before targeted edits; the corrected diff, 43 relative links, whitespace and known-private-value exclusion checks PASSED. Application tests are NOT RUN again because only Markdown changed; source, dependencies, runtime settings and data are unchanged.

## Signup password requirements (2026-12-08)

- Owner reported the actual website signup/code flow worked and requested password conditions. Record this as owner-reported signup acceptance, not independent observation of every login/security preference transition. No owner password, email/code or private account data was read. Transport and synthetic code-flow evidence remain separately recorded above.
- Raised the signup minimum from Django's default eight to 15 characters, retained the 128-character API maximum and existing common/all-numeric/personal-similarity validators, and allowed spaces/passphrases without composition rules. Login/security-setting inputs retain compatibility with existing passwords. Added boundary/weak-password/no-mail/passphrase/legacy-login tests and updated the API contract. Current checks are pending; no real email should be sent by tests.
- Added a scoped password-requirements continuation for the existing frontend chat. Integration owns backend/shared files and live preview lifecycle; frontend owns visible rules/browser constraints/tests in its assigned checkout. No dependency, migration, external strength-check service, extra chat/branch or account-data change is needed. Build/check/commit the backend checkpoint before dispatching its exact baseline.
- Initial tests NOT PASSED due to synthetic fixture assumptions: the intended too-short example was actually 15 characters, and the chosen repeated word was not in Django's bundled common-password set. Corrected the fixture to 14 characters and used a known blocked password; full integration rerun PASSED 63/63 with system checks clean. Tests used in-memory email and a disposable database; no real email or owner account change. Browser/UI checks remain pending frontend delivery.

## Password recovery implementation started (2026-12-08)

- Password policy checkpoint `f9af315` passed 63 backend tests and was assigned to the existing frontend chat. Actual forwarded API rejection of a synthetic 14-character signup password PASSED with the server's 15-character error and no mail request. That frontend assignment remains independent and unintegrated while checks run.
- Owner selected forgot-password email reset as the next feature. Added the recovery contract and queued handoff for that same chat after password UI integration. Implementation adds generic request/dummy challenges for unknown/inactive addresses, purpose-bound single-use reset, unchanged login-code preference, password-policy/reuse checks, session/auth-code invalidation, no automatic login, and a password-changed notification whose failure cannot undo the reset. Existing email-code send/guess budgets are reused; synchronous SMTP timing remains a documented public-launch limitation.
- Reviewed Django's dry-run-generated choices-only migration for `password_reset`; no user/schema reset or data update is involved. Added synthetic reset tests for normal/failure/permission/security boundaries. Recovery tests/migration drift/runtime and frontend acceptance remain pending. No real email, owner password change, dependency or additional chat/branch is introduced by automated implementation checks.
- Recovery's first 13-test run had one NOT PASSED expectation: immediate post-reset login still correctly obeyed the existing login-code resend cooldown. Updated the test to assert 429 first, then advance only the synthetic test clock; the full 76-test integration rerun PASSED. Added concurrency coverage and all 14 recovery tests PASSED, proving only one simultaneous reset/code use and one change notice succeed. Code delivery and notifications used in-memory test mail only. Frontend password-rules checkpoint `2c08b06` separately reports 63 tests/type/lint/build passed and awaits integration.
- Final backend source image rebuild PASSED with cached dependency layers and no new package/image payload. Full final integration suite PASSED 77/77 with system checks clean; migration drift PASSED. Reviewed source/docs whitespace and known-private-value exclusion PASSED. Commit this backend/contract milestone before integrating the completed password frontend and dispatching recovery screens. Live local-file combined recovery and owner real-mail reset acceptance remain pending; automated checks do not change owner passwords.
- Backend recovery saved as `db3231e`. Reviewed password frontend `2c08b06`: only its assigned handoff and five frontend source/test/doc files changed, with accessible three-rule guidance, signup-only native/code-point length checks and server-error rendering. Its 63 tests, TypeScript, lint and production build passed in a network-disabled uniquely tagged check image; the live preview was untouched. Source equality and incoming whitespace are checked before the integration commit; live browser password/rerender acceptance remains for the combined preview window. Recovery UI will start from that committed merge baseline in the same existing chat.

## Combined password/recovery acceptance (2026-12-08)

- Password UI integrated as `fc57363`; existing frontend chat then delivered recovery `0b7fc25`, with generic request, code/new-password/confirmation, resend/errors/cancel, restoration protection, explicit login and notification-only failure handling. Scoped frontend tests PASSED 97/97, TypeScript/lint/production build PASSED. No dependencies, lock, Compose/network or forwarding changes. Integration reviewed the incoming scope and independently reran all 97 tests in the source-matched image with network disabled; all passed.
- Backend migration SQL preview PASSED as a no-op choices change; migration 0003 applied only to the separate integration database. Temporarily switched only that backend to private file delivery and exercised recovery through actual Next.js HTTP forwarding: exact-expiry rejection, replacement ID/code rejection, purpose separation, short-password rejection, single-use reset, notification, old/new password login, two old sessions rejected, another account unaffected, generic unknown request and no automatic login all PASSED. Only exact synthetic challenge timestamps were adjusted for expiry/cooldown. Removed two uniquely identified synthetic users/challenges and three wholly synthetic email files; no owner account/password was changed.
- The first integration frontend rebuild missed its package-layer cache and stalled in installation; stopped only that command. Reused the frontend chat's already-tested source image instead. Final app/client/recovery-test hashes match merged source after line-ending normalization; the frontend tree equals `0b7fc25`. Tagged only the Open Career preview image and restarted only its frontend; no new versions/global packages or old-project cleanup. Backend source image build used cached dependencies.
- Browser checks PASSED: visible associated signup rules, native 15-character minimum error before a short signup could submit, and 390x844 no observed horizontal overflow. Recovery login link, generic unknown-address request, actual reset-form labels/rules/countdown/resend cooldown, Tab from code to New password, cancellation and mobile overflow inspection passed. No new reset password/code was entered or submitted in the browser; that credential change remains owner-manual acceptance. Signed out through the UI before public-form checks and left the preview signed out. Reset temporary viewport. Deleted only the exact unknown synthetic browser challenge afterward; no account/mail was created by that dummy request.
- Restored previously owner-approved SMTP and verified its selected backend without sending any additional real email. Preview services remain available locally. Real mailbox reset/new-password submission is NOT RUN by automation; acceptable for publishing tested code/API/forms, and required as the next owner acceptance step. Full accessibility, public abuse/timing protection, compromised-account recovery, notification retries and production/load checks remain outside this milestone. Documentation/secret review and final integration commit/push follow below in chat.
- Final documentation/publication review PASSED: 58 relative links resolve, working/staged whitespace is clean, frontend source matches its tested delivery, and pending history/source excludes seven known private runtime/sender values. Private env files remain untracked. The final integration commit and verified non-force push identifier are reported in chat; no secret-bearing files, runtime outputs or owner account data are included.

## Delegated full verification and repeatable local checks (2026-12-08)

- Owner requested the agent perform all checks and continue independently. Returned browser control to automated work without entering a new credential; the real owner account/password remains untouched. Owner real-mail reset acceptance stays NOT RUN and is not a prerequisite for synthetic local verification or the next safe tooling task.
- Re-ran the full backend suite under integration and original settings: both PASSED 77/77; migration drift PASSED. Frontend PASSED 97/97, TypeScript, zero-warning lint and integration production build in the existing network-disabled image. No dependencies, service configuration or live schema changed; no real mail was sent. This updates the earlier original-settings evidence from 59 tests to the current 77.
- Next small task: added a one-command PowerShell verification runner and guide. It uses existing project images, explicitly prevents pulls, refuses stale frontend source, checks the backend database/email target, runs disposable suites/builds and read-only preview/privacy probes, and reports unavailable/skipped checks honestly. No remote CI/runtime, new dependency, new chat/branch or application model is introduced. The runner's own successful and stale-image refusal checks remain pending before review/commit/publication.
- Runner syntax/source preflight PASSED and the complete command PASSED end to end: database/email target, Django/dependency/migration checks, 77 tests under each settings mode, 97 frontend tests, types/lint, both production builds, website/readiness/uncached CSRF and the intentional anonymous 403. A deliberately outdated existing frontend image was correctly refused with exit 1 before suites ran; that expected failure makes the safety check PASSED. No pull, service restart, real email or owner-data mutation occurred. A harmless pip cache warning was removed by disabling cache for the read-only dependency check; direct rerun and unreachable-preview guidance checks follow before final review.
- Final targeted reruns PASSED: warning-free `pip --no-cache-dir check`, script syntax, deliberate unavailable-loopback response guidance and the intentional anonymous 403 path. The image guard also checks for extra stale app/lib/test files; final source/inventory preflight and expected stale-image refusal PASSED. Tested runtime is existing PowerShell 7.7.0; standalone Windows PowerShell 5.1 execution is NOT RUN, acceptable for the configured environment and explicitly qualified in the guide.

## Private applicant profile contract and parallel split (2026-12-08)

- Local verification runner published as `3534f18`; clean main equals origin at preflight. Owner asked what the frontend could do concurrently and explicitly selected the recommended private applicant profile. Reuse the existing feature chat/checkout/branch, currently clean/idle at its delivered recovery checkpoint; no new chat or environment is needed.
- Added the private-profile v1 contract: optional headline/location/about/portfolio/GitHub fields, verified current-owner GET/PATCH only, blank reads without record creation, strict string/length/URL/owner validation, no external fetching/public profile, safe partial/concurrent saves and no-store/CSRF/session rules. A separate optional `profiles` app/table avoids extending identity/security inputs; no existing-user backfill or data change is proposed.
- Added scoped frontend mock-first assignment and recorded ownership. Integration owns backend/schema/API/shared docs/runtime; frontend owns profile client/form and tests in its worktree. Save/review this documentation baseline and dispatch its exact commit before independent backend implementation. New profile behavior tests are NOT RUN yet, acceptable for contract preparation only; they are required before feature completion/publication. No dependency/image download, service change, migration, real data/mail or remote runtime is included in this checkpoint.

## Private profile backend implementation and live API checks (2026-12-08)

- Contract checkpoint `3d4ccbe` delivered to the existing frontend chat, which is building the profile UI/client/tests independently in its assigned worktree. Integration added `profiles` models/serializer/view/route/migration, included the app in the reviewed Docker context/settings, and shared the verified-active-personal-account permission with the account endpoint. No new dependency, account identity input or permission grant.
- GET returns truthful blank defaults/owner ID/null timestamp without creating a row. PATCH validates strict strings/lengths/http(s)/credential-free URLs/exact GitHub host, rejects owner/security fields, preserves omitted fields, allows explicit blank clearing, and serializes first/partial saves by locking the authenticated owner. A password/status change detected during locking denies the write. All private reads/writes use verified sessions, normalized CSRF and uncached JSON responses; no linked URL is fetched.
- Profile-specific PostgreSQL tests PASSED 16/16; full integration suite PASSED 93/93, including existing auth/recovery tests after shared-permission extraction. Migration drift PASSED. No application test failures occurred. Coverage includes blank reads, normalization, length boundaries, unsafe URLs/types/privilege input, two-owner isolation, CSRF/content-type/method rejection, session loss, deletion cascade, literal HTML-like JSON and concurrent first saves preserving disjoint fields.
- Backend image rebuild PASSED using cached dependencies; source-only layer updated without new package/image payload download. Reviewed generated migration SQL: new profile table plus FK only. Applied it to the separate integration database, confirmed existing user count unchanged and no profile backfill, then refreshed only the integration backend with the existing approved SMTP configuration. No owner account/profile data was read/changed by fixtures and no external mail was sent.
- Actual Next.js-forwarded profile API checks PASSED using two uniquely named synthetic accounts: blank noncreating read, create/normalize, partial save/clear, wrong-owner query isolation, invalid/unsafe/owner-spoof input rejected without erasing data, missing/wrong-origin CSRF, 415/405 handling, anonymous rejection, isolated logout and unchanged other account. Removed only exact fixture users/profiles afterward; no auth challenge/email was requested. Frontend/browser/profile manual acceptance remains pending its scoped delivery; code publication waits for the combined review.
- Backend checkpoint `8a80166` saved. Early frontend review identified a cross-tab session-switch gap: a precheck could observe A while a later token bootstrap/PATCH uses B cookies, allowing the old draft to target B before response mismatch detection. Added required `X-Open-Career-User` expected-owner precondition (not a selectable target), server403 on missing/mismatch, contract clarification and two regression tests. Sent the exact coordinated delta to the frontend chat while its work remains uncommitted; shared checkpoint will follow for explicit merge when clean. Rerun profile/full/live checks before publishing this fix.

## Profile integration continued (2026-12-09)

- Reviewed retained account-switch fix with no unrelated edits. Before the interruption, profile tests PASSED 18/18 and full integration suite PASSED 95/95. Actual frontend-proxied checks PASSED with the expected-owner header: stale/missing account identity rejected before any write, matching-owner saves accepted and both synthetic fixtures cleaned. No real email or owner data was changed. Save this reviewed shared checkpoint and explicitly bring it into the frontend branch when clean.
- Existing frontend chat stopped at a usage limit before its scoped commit. It reports 165 passing tests plus corrected TypeScript, lint and both production builds; final command output reported normalized source/inventory equality for 17 app/lib/test files but the overall command had nonzero exit. Resume the same assigned chat to investigate/report that status, finish its handoff/commit and merge this shared checkpoint. Do not assume a completed feature or publish until combined verification succeeds; no paid upgrade/new agent or scope expansion is required by this continuation.
