# Frontend personal accounts: task handoff

## Assignment and baseline

- Owner authorization: 2026-12-06, prepare the first frontend feature chat while the original chat coordinates integration.
- Status: Codex frontend chat created on 2026-12-08; workspace verification and assignment synchronization precede implementation.
- Visible chat title: `Open Career frontend accounts`; chat ID `01a25624-887f-7c63-a1d9-04ec22b96456`, host `local`. The owner explicitly authorized the integration chat to send scoped instructions and coordinate this assignment.
- Application baseline: `6747c123c3186d3c0cbd4c5cc23378d5729adbf1` on `main`.
- The worktree starts from the later preparation commit that introduces this handoff. Find that checkpoint with `git log -1 --format=%H -- docs/handoffs/frontend-accounts.md` before editing; record it in the results below. Do not reset to the older application baseline.
- Feature branch: `codex/frontend-accounts`.
- Active feature checkout: `C:\Users\HP\.codex\worktrees\6bd3\open-career` (Codex-managed).
- Earlier manual checkout: `C:\Users\HP\.codex\worktrees\open-career-frontend\open-career` is inactive and must not be edited or started. Integration verifies both checkouts clean before releasing the assigned branch there and attaching it in the active checkout; no files/data are deleted or copied.
- Integration checkout: `C:\Users\HP\Desktop\projects\open-career`, branch `main`. The frontend chat must never edit there.
- Contract: [Personal account API v1](../api/accounts.md), Git blob `7f4105531f53b72e53ed18b820fad0e60338d645` at the application baseline. Coordinate any contract change before proceeding.

## Read and verify first

Read `AGENTS.md`, `docs/requirements.md`, `docs/architecture.md`, `docs/progress.md`, this handoff, and the account API contract. Verify `Get-Location`, `git branch --show-current`, `git status --short --branch`, and `git worktree list`. Stop dependent edits if the checkout/branch is wrong or unexpected work is present; report the actual state rather than switching branches in another chat's checkout.

The existing backend has 33 passing tests and live account checks recorded on 2026-12-06. Those results are historical evidence, not frontend or combined-stack verification. No frontend exists at assignment time.

## Goal and visible behavior

Build a local Next.js/React interface using TypeScript and Tailwind CSS, with:

1. Registration with email/password and optional names, followed by explicit sign-in; registration must not pretend the user is already signed in.
2. Sign-in with clear invalid-credential and connection-error states.
3. A private account screen showing only the current account's returned fields and a truthful unverified-email state.
4. Session restoration on refresh, loading states, and sign-out that clears private screen state.
5. Accessible labels, keyboard use, visible focus, mobile layouts, and restrained Open Career branding. Use CSS and text; no image/model downloads are required.

Use only documented endpoints and fields. Preserve password whitespace. Do not show working password recovery, email verification, recruiter, CV, or job controls when their APIs do not exist. Avoid invented dashboard statistics, candidate scores, and fabricated evidence.

## File ownership

| Owner | Allowed edits |
| --- | --- |
| Frontend chat | `frontend/**`, including its package input/lock, tests, local Dockerfile/Compose configuration, and README; this handoff's status/results |
| Integration chat | `AGENTS.md`, root README/ignore rules/examples, `docs/progress.md`, requirements/architecture/API contracts, `backend/**`, `infra/**`, shared runtime configuration and integration checks |

Do not edit files outside the frontend allocation, including shared dependency locks, settings, migrations, or this handoff's assigned scope. Send needed shared changes to the owner for the integration chat. No editing the main checkout, merging, pushing, deploying, additional chats/agents/worktrees, or changing the API contract is included in this task.

## Local environment allocation

| Resource | Allocation |
| --- | --- |
| Frontend Compose project | `open-career-frontend` |
| Frontend config | `frontend/compose.yaml`, owned by the frontend chat; paths resolve relative to this file |
| Browser binding | `127.0.0.1:3100`, reserved; recheck availability before starting |
| Frontend dependencies/build/test output | Project-owned container images/volumes; keep generated outputs and dependencies outside Git |
| Backend integration project | `open-career-auth-integration`, reserved for integration chat |
| Backend integration port | `127.0.0.1:8100`, reserved; no PostgreSQL host port |
| Backend database | A separate Compose-owned database volume/test database, created and operated only by integration chat |

These names/ports are allocations, not running environments. The existing `open-career-dev` database and its private `.env` are not the frontend's test environment. Do not copy that `.env` or run the default shared stack from this worktree. Do not share mutable test data or use other projects' images/containers/volumes as environments.

Choose supported exact frontend package versions and an image pin after checking official compatibility/security documentation. Commit a reproducible lock. Disclose necessary downloads, approximate storage and network effects before doing them; then perform ordinary project dependency work in the isolated local environment under the owner's existing authorization. Tool/sandbox permission prompts still apply. Do not install Windows/global packages, enable remote execution/CI, use paid APIs, or add AI models. Keep frontend telemetry disabled. Choose and record modest service limits; measure actual local memory/storage before assuming the full stack fits.

## API connection and parallel work

- Browser requests must use relative `/api/v1/...` URLs with cookies, `no-store`, and CSRF handling exactly as specified in the contract. Keep passwords and CSRF tokens out of localStorage and logs; keep CSRF tokens in memory and replace them after sign-in.
- Implement a frontend-local API client and tests using synthetic mocked responses first. Mocks belong only in tests or an explicitly labeled preview; never report mock sign-in as a real backend success.
- A same-origin browser entry point and reviewed forwarding/cookie/origin handling are required for live testing. Integration chat owns the backend configuration and the decision about how the local frontend forwards API traffic. No live target or forwarding mechanism is approved by this handoff alone.
- The frontend chat may build the UI and mock tests while integration chat prepares the connection. If forwarding is needed in Next.js configuration, agree the exact arrangement with integration chat before implementing it. Do not disable CSRF, add wildcard CORS/trusted origins, or expose services on the LAN to fix connectivity.
- Until the integration setup is delivered, record live browser/backend checks as NOT RUN and the task as awaiting integration, not complete. Continue independent UI work while that dependency is pending.
- Bring integration updates into the feature branch explicitly after coordination. Files do not synchronize between checkouts. Never run parallel migrations or backend tests against the integration chat's mutable database.
- Before starting this assignment, integration directs a fast-forward to the setup commit recording the active chat/check-out. Verify the expected branch and clean status again. This setup synchronization is allowed; do not merge other changes without coordination.

## Acceptance and checks

- Production build, TypeScript checks, and the chosen lint checks pass inside the local isolated environment. List actual commands and results.
- Meaningful frontend tests cover the session/CSRF flow, token rotation, 400 field/generic errors, anonymous `/me/` returning 403, 204 logout without JSON, stale-session state clearing, and connection failures. Do not confuse all 403 responses with an expired session: mutation CSRF failures need an appropriate error/retry path.
- Forms prevent duplicate submits, display accessible field/general errors, and keep private account content hidden until session restoration succeeds. Private account/session data must not be statically generated or shared through server caches.
- Inspect mobile and desktop rendering and keyboard behavior using available supported local browser tooling. If unavailable, report NOT RUN with the limitation; do not install host browser software implicitly.
- Combined live checks, performed with integration chat after its environment is ready, must exercise synthetic registration, explicit login, refresh/restoration, current-account display, logout, failed login, and separate-account isolation. Delete only test-created records through an agreed cleanup procedure.
- Review the diff/staged paths and ensure no secrets, dependencies, generated builds, or real applicant information are included. Use meaningful local commits in the required format, for example `page.tsx: Added personal account screens`. Never push without separate owner approval.
- Update this handoff with commit identifiers, commands/results, pending integration needs, and limitations. Do not edit `docs/progress.md` from the frontend branch. Integration chat reviews one branch at a time and reruns relevant checks on the combined result before completion.

For each reported check use PASSED, NOT PASSED, or NOT RUN, state whether it is acceptable for the current stage, and give the fix for unacceptable results. A mock-tested interface is not a fully verified account application or public launch.

## Frontend chat results

- Preparation checkpoint: `40bed07c28cfb3b93ea5a8a87100212c29dc4958`, verified clean on `codex/frontend-accounts` in the assigned Codex-managed checkout before edits on 2026-12-08. Account contract blob remains `7f4105531f53b72e53ed18b820fad0e60338d645`.
- Implementation status: assigned frontend implementation and local acceptance checks completed; integration reported successful live verification of frontend `4e5b57f` with integration main `62880a7` on 2026-12-08. Ready for integration's branch review/merge and the owner's manual preview. This is not public-launch or production-readiness approval.
- Commits: `aa6b6ff` added the personal-account UI/client/environment/tests; `0f1799b` merged coordinated integration commit `373e9b7`; `82290c5` added optional isolated forwarding; `7f50b32` merged coordinated guidance checkpoint `62880a7`; `4e5b57f` recorded independent validation results. This integration-results documentation checkpoint's identifier is reported in chat. No push by the frontend chat.
- Workspace/contract checks — PASSED; acceptable: assigned branch/path/baseline matched, starting tree was clean, and account contract is unchanged.
- Dependency setup — PASSED; acceptable: exact versions/lock and Linux/amd64 Node image digest recorded, locked install completed in the project image without host installation or lifecycle scripts. Replaced unsupported ESLint 9 and incompatible bundled lint peers with ESLint 10 plus supported direct plugins. Next.js security update announced for 2026-12-15 must be reviewed when available.
- Resource sample: C: free approximately 76.4 GiB before downloads; Docker engine memory 7.575 GiB; host available physical memory approximately 349 MiB after Docker startup. The frontend service is limited to 2 GiB/2 CPUs/256 processes and checks run sequentially. These are point-in-time observations, not capacity guarantees.
- Post-build storage sample: C: free approximately 66.0 GiB, a decrease of about 10.4 GiB since the pre-download sample, exceeding the initial approximate 1–3 GB allowance. Image logical sizes are 1,292,534,818 bytes (workspace) and 1,336,355,109 bytes (integration production); these share layers and must not be summed as unique disk use. Docker images/cache/WSL storage and unrelated host activity can affect the free-space change. No pruning or deletion was performed. This sample predates integration's live verification and is not a current resource measurement.
- Mock/configuration tests — PASSED (32/32): `docker compose -p open-career-frontend -f frontend/compose.yaml run --rm --no-deps frontend npm test`. Acceptable for protocol/UI transitions and fixed-target config only. First run was 22/23: delayed heading focus interrupted first-name typing; layout-phase focus fixed the regression, and rerun passed without the initial module/cache warnings. Nine forwarding checks were added afterward; final 32-test rerun passed.
- TypeScript — PASSED: same container command prefix with `npm run typecheck`. Acceptable: application and tests type-check. Initial test query options were invalid; corrected options and rerun passed.
- Lint — PASSED: same prefix with `npm run lint` (zero warnings). Acceptable: TypeScript, React Hooks and Next rules passed. Initial synchronous-effect state updates/internal anchor were corrected before successful rerun.
- Production build — PASSED: same prefix with `npm run build`. Acceptable: Next.js compiled and type-checked; `/` is dynamic and private identity is never prerendered. Build ran within the Compose resource limits. No live backend was used.
- Optional forwarding production target — PASSED: `docker build --target production --build-arg OPEN_CAREER_API_ORIGIN=http://backend:8000 --tag open-career-frontend:integration frontend`. Acceptable for build/configuration only. Reviewed Next 16.5.1's installed proxy implementation and built rewrite manifest; corrected the destination's missing final slash before the successful tests/build rerun. This is not live forwarding verification.
- Optional Compose configuration — PASSED: `docker compose -p open-career-frontend -f frontend/compose.yaml -f frontend/compose.integration.yaml config --quiet` and resolved JSON inspection. Acceptable: only own default network plus `open-career-auth-integration_frontend-api`, exact server-only target, loopback 3100, no database-network attachment. Allowed development asset hostname is only `127.0.0.1`; Django owns exact Origin/port enforcement.
- Dependency tree/audit — PASSED: same prefix with `npm ls --all` and `npm audit --audit-level=high`; audit reported zero vulnerabilities on 2026-12-08. Optional packages for other platforms/features are intentionally absent. This does not establish absence of unpublished vulnerabilities or production readiness.
- Live browser account flows — PASSED (integration-reported, not rerun by this frontend chat). Acceptable for local acceptance: integration used the IAB at `http://127.0.0.1:3100` to verify registration followed by explicit sign-in, invalid-credential alert, valid sign-in/current-account fields, refresh/session restoration, sign-out and refresh with no private content. The previous NOT RUN status is superseded by this actual integration run against the committed frontend.
- Desktop/mobile/basic keyboard smoke inspection — PASSED (integration-reported). Acceptable for the assigned smoke check: desktop and 390×844 mobile login/registration were inspected with no horizontal overflow; basic Tab focus moved from first name to last name. Full accessibility audit — NOT RUN; acceptable to defer for this local slice, but this smoke inspection does not establish complete keyboard, assistive-technology or accessibility compliance.
- Live forwarding/session/isolation probe — PASSED (integration-reported). Acceptable for the local connection: a real urllib probe through Next.js at `http://frontend:3000/api/v1` checked two separately registered/signed-in cookie jars, own-user isolation despite a foreign `user_id` query, invalid sign-in, multiple Set-Cookie forwarding, no-store, logout HTTP 204 and the other session remaining unaffected. Old-token, missing-token and wrong-origin HTTP 403 responses were intentional and correct CSRF rejections. The successful browser flow also exercised the reviewed Origin/cookie/token connection; no mock transport was used for these live checks.
- Synthetic fixture cleanup — PASSED (integration-reported). Acceptable: integration removed exactly the two UUID-named probe users and the signed-out browser fixture, matching its primary key 1 plus exact synthetic email/name. Integration reports no user-owned records were touched. This frontend chat performed no database operation or cleanup.
- Preview/lifecycle handoff: integration reports the frontend `open-career-frontend` and backend/database `open-career-auth-integration` remain running for the owner's requested manual preview, bound to loopback 3100/8100. The IAB is signed out, retained as a deliverable, and its viewport was reset. Do not stop or alter these services during this handoff. Backend lifecycle/data ownership stays with integration; future UI feedback is coordinated separately. This documentation-only update changes no code/configuration, services or shared documents.
- Documentation-only check reruns — NOT RUN for application tests/builds; acceptable: the prior frontend checks above and integration's live results apply to unchanged code/configuration. Review the handoff diff, staged filename and whitespace before the local documentation commit. Policy update `62880a7` was already read and merged after the clean forwarding checkpoint.
- Final scoped/staged review — PASSED: implementation commits contain only frontend files and this results section; shared changes came only from the explicitly coordinated merges. Whitespace checks passed; no credentials, dependencies, builds or real applicant data were staged. This targeted review is not a general security guarantee. Working tree was clean after both implementation checkpoints and each merge; final result-note commit identifier is reported in chat.
- Remaining limits: no production launch, verification/recovery, abuse controls, jobs, CVs, recruiter access, or AI work in this assignment.
