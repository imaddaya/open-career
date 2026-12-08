# Frontend email verification assignment

- Owner authorized mandatory signup verification and optional login email codes on 2026-12-08, with frontend updates and reviewed milestone pushes through integration.
- Reuse the existing visible frontend chat, checkout `C:\Users\HP\.codex\worktrees\6bd3\open-career`, branch `codex/frontend-accounts`. No new chats/worktrees are assigned. First verify clean Git state and coordinate a fast-forward to the integration contract checkpoint containing this handoff before editing.
- Implementation contract: [email verification flow v2](../api/email-verification.md), plus unchanged session/CSRF/privacy rules in [account API](../api/accounts.md). The v2 contract overrides the previous no-verification signup flow. Integration owns backend/schema/API/settings, root docs and publication.
- Allowed edits: `frontend/**` and this handoff's results only. Do not update old completed handoff results or shared progress/API files. Coordinate shared needs through this chat; integration reads your results. Do not push independently.
- Build verification UI/client/types/tests for every v2 transition, server-authoritative expiry display, resend/replacement/cooldown, wrong/expired/exhausted codes, 429/503, login without code when disabled, login with code when enabled, fresh CSRF after final login, and password-plus-email-confirmed account preference changes. No private account rendering during pending login. Do not use mock email codes in the live UI or expose local outbox data through the frontend.
- Keep the existing local Docker allocation/ports/network and dependency lock. No new packages are expected; disclose any necessary changes first. Integration will pause/restart the current preview for coordinated implementation/testing. Do not operate backend/database migrations or private SMTP configuration. Frontend service lifecycle must be coordinated because the owner currently has its preview open.
- Test the state machine, errors and accessibility/focus, run frontend tests/type/lint/build checks within its isolated container, use meaningful reviewed commits in the required filename/past-tense format, and record precise results/limits below. Shared contract commit must be brought in explicitly; do not merge with uncommitted work. Integration will deliver final backend commits and arrange real browser/mail tests afterward.

## Results

- Baseline checkpoint: pending frontend confirmation.
- Implementation: not started.
- Checks: NOT RUN; acceptable for assignment preparation only.
- Integration requests: backend flow v2 and explicit test window pending; real SMTP credentials will be handled privately by the owner/integration.
