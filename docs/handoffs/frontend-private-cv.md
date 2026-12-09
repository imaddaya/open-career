# Frontend private CV assignment

- Owner authorized this feature and coordinated parallel frontend work on 2026-12-09. Reuse only existing chat `Open Career frontend accounts`, checkout `C:\Users\HP\.codex\worktrees\6bd3\open-career`, branch `codex/frontend-accounts`. No new chat/branch/worktree.
- Baseline: integration will supply the exact committed checkpoint containing this handoff and [private CV v1 contract](../api/private-cv.md). Verify clean assigned checkout, then fast-forward that checkpoint before edits. Read AGENTS, requirements, architecture, progress, account/email/profile contracts and this handoff.
- Allowed: `frontend/**` and this handoff's results. Integration owns backend/new CV app/schema/migrations, API/shared docs, infrastructure/storage/lifecycle, dependency locks, integration tests and publication. Coordinate contract needs through integration. Do not access other checkouts, real PDFs/accounts, credentials, mutable integration DB, live preview services/tag or external email.
- Build mock-first against the exact CV contract while integration builds backend storage/API. One private current PDF, 5 MiB, upload/download/replace/delete, required owner/version preconditions, explicit replace/delete confirmations, error/uncertain-write refresh behavior and memory-only state. No PDF preview/parser, CV extraction/AI, public URL, new images, dependencies or scope expansion.
- Test in a unique source-matched image with existing cached dependencies, network disabled, no host ports and existing resource limits, separate from live preview. Do not overwrite `open-career-frontend:local` or restart services. Report image tag/ID and normalized source/config/package equality. Run meaningful tests/type/lint/default and forwarding builds, inspect staged files/whitespace, commit allowed files with filename/past-tense format, do not push. Return commit/clean state, failures/fixes and checks/limits. Integration owns combined browser/runtime acceptance/publication.

## Results

Pending assigned frontend delivery.
