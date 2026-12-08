# Frontend password recovery assignment

- Owner selected forgot-password email reset after password requirements on 2026-12-08. Continue only the existing frontend chat, managed checkout and `codex/frontend-accounts` branch. Complete and report the password-requirements checkpoint first; integration supplies a committed combined recovery baseline before this implementation starts.
- Allowed: `frontend/**` and this handoff's results. Read [recovery contract](../api/password-recovery.md), account/email contracts and shared instructions. Integration owns all backend/schema/API/shared docs, SMTP, service lifecycle and publication. No additional branches/chats/worktrees, dependencies or paid/external services are assigned.
- Implement generic email request, reset code/new password/confirmation, signup-equivalent password guidance, resend/errors/cooldown, cancellation and success followed by explicit login. New client methods must reject incorrect purpose/result shapes. Preserve existing signup/login/security flows; reset codes must go to reset-password only. No old/new password or code in browser storage/logs. Keep restoration races suppressed during pending reset/mutations. No request on confirmation mismatch; clear submitted code/password fields. Notice-delivery failure remains successful password reset and must not cause automatic mutation retry.
- Add meaningful client/UI tests for normal flow, unknown-account generic wording, mismatch, 400 password/code errors, expired/locked/replaced codes, 429/503/CSRF, notification failure, cancellation/restoration and explicit login. Run isolated tests/typecheck/lint/build. Use a unique temporary check image/override outside source; do not replace or restart the owner preview image/services. Do not send real emails/read credentials/change owner data or push. Record exact checks/failures/limits/scoped commit and clean state below.

## Results

- Pending committed combined baseline and frontend implementation.
