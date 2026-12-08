# Signup password requirements assignment

- Owner requested visible password conditions after reporting that the real signup flow worked, 2026-12-08. Continue only the existing frontend chat/checkout/branch; no additional chat or branch is assigned.
- Baseline: integration will send the committed backend/contract checkpoint. First verify clean assigned checkout and fast-forward `codex/frontend-accounts` to that checkpoint. Do not edit another checkout. Read shared instructions and account/email contracts first.
- Allowed edits: `frontend/**` and this handoff's results. Integration owns shared progress, backend/settings/API, SMTP and publication. Existing service/image allocation is shared with the owner preview; do not rebuild/tag/restart it until integration coordinates. Use a uniquely tagged temporary check image so the live preview's image is not overwritten. No new dependencies or host packages are expected.
- Policy: signup passwords require 15–128 characters; spaces/passphrases allowed; backend rejects common/all-numeric/name-or-email-like passwords. No uppercase/digit/symbol composition rule. Show clear accessible requirements beside the signup password input and enforce the signup minimum in browser validation. The backend remains authoritative for common/similarity checks. Preserve password whitespace, paste/autofill, in-memory handling and erasure on submission; never log passwords or send them to strength services. Do not add login/security-setting minimums: existing shorter passwords must still authenticate.
- Add meaningful tests for visible rules and their accessible association, signup length validation, server password-error display, and unchanged existing-password login. Run isolated tests, typecheck, lint and build as appropriate. Report actual failures/fixes/limits, scoped commit and clean state. Do not send real emails, read credentials, modify shared backend data or push independently. Integration will review, rebuild the preview and run combined checks.

## Results

- Pending frontend implementation and checks.
