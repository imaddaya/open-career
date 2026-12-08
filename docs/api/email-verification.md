# Email verification and optional login codes: flow v2

Status: implemented and locally checked, 2026-12-08; see [progress](../progress.md). This supersedes the original registration/login transitions in account API v1; existing session/CSRF, strict input and own-account rules still apply. Owner-approved SMTP is active; the owner confirmed transport receipt and reported successful real signup/code entry. [Password recovery](password-recovery.md) adds purpose password_reset and its own completion endpoint; ordinary verify-email cannot redeem reset codes. Real mailbox password-reset submission remains owner-manual acceptance. No public launch is included.

## Product behavior

1. Signup always requires an emailed six-digit code. Code lifetime is exactly 30 minutes from server issuance, with rejection at or after the expiry instant.
2. Signup stores a temporary pending registration, not an active user. A successful code creates the verified account; it does not sign in automatically. Pending credentials are hashed. Abandoned pending data can be pruned after 24 hours without deleting user accounts.
3. New accounts default to email codes enabled for login. Users may enable/disable them in their signed-in account settings. A change requires the current password and a fresh email code, bound to that signed-in session; a checkbox alone cannot weaken account security.
4. Login with correct password and enabled codes returns a challenge, never a session yet. Only the valid emailed code establishes the session. Previously created local accounts with unverified email must also prove email ownership on their next login, even if login codes are disabled.
5. Resending generates a new opaque challenge ID and a different code; every previous ID/code is invalid. Codes are single-use, purpose/account-bound, stored as keyed digests, never returned in API JSON or application logs, and never saved in browser storage.
6. Defaults: 60-second resend cooldown; at most 5 sends per email per hour; at most 5 wrong entries per issued code and 20 code attempts per email per hour. Additional durable IP/network and password-login limits protect send/guess endpoints. Resending does not reset the email-wide attempt budget. Code checking/sending is serialized to prevent concurrent reuse/races.
7. Delivery failure returns a controlled 503, creates no verified account/session and does not invalidate a previously valid code unless the replacement was successfully sent/committed. SMTP acceptance does not guarantee inbox delivery; bounced/spam/delayed/quota-limited mail remains a real delivery concern.

## Common representations

The account representation gains `login_email_code_enabled: boolean`; all existing fields remain. These are server-controlled preference/verification fields, not allowed in public registration input.

```json
{
  "verification": {
    "id": "opaque-UUID",
    "purpose": "signup",
    "email": "applicant@example.com",
    "expires_at": "2026-12-08T18:30:00+00:00",
    "resend_after": "2026-12-08T18:01:00+00:00"
  }
}
```

Purposes are `signup`, `login`, or `login_setting`. Clients keep the current challenge in memory, accept the replacement ID after resend and use the server timestamps for display; only the server decides whether it is valid. Never store passwords, email codes or CSRF tokens in local/session storage. If a signup page is lost/reloaded, start signup again to request a new challenge; no active account was created yet.

## Endpoints

All mutations are CSRF-protected JSON requests, including anonymous calls. All responses are uncached.

| Endpoint | Input | Success |
| --- | --- | --- |
| POST `/api/v1/auth/register/` | Existing email/password/optional names | 201 common verification object, purpose signup; no user/session yet |
| POST `/api/v1/auth/login/` | Email/password | 200 existing user + rotated CSRF/session when verified and login codes disabled; otherwise 202 verification object, purpose login |
| POST `/api/v1/auth/verify-email/` | `verification_id` UUID, `code` exactly six ASCII digits (string, leading zero preserved) | 200 results below |
| POST `/api/v1/auth/resend-email/` | `verification_id` UUID | 202 replacement verification object; update both ID and times |
| POST `/api/v1/accounts/login-email-code/` | `password`, `enabled` boolean | 202 verification object, purpose login_setting; requires verified current session |

Verification success:

- Signup: `{"verified":true,"purpose":"signup"}`; display confirmed email then require explicit login.
- Login: `{"verified":true,"purpose":"login","user":{...},"csrfToken":"<fresh-token>"}` plus session cookie; replace the CSRF token and show account.
- Login setting: `{"verified":true,"purpose":"login_setting","user":{...}}`; update current-account preference; no new login session is created.

CSRF bootstrap/logout/current-account paths are unchanged. Existing unverified sessions cannot read the private account or change security settings. An unknown email, inactive account or wrong password still returns the same generic 400 login failure. An existing registered email receives a registration response of the same shape without another email/account/password change; show wording such as 'If this address can be registered, check your email. Already registered? Sign in.' This response parity does not claim to eliminate all SMTP timing side channels.

## Errors and frontend requirements

- 400 invalid input/unknown/replaced/used code: `detail` and optional `code: "invalid_code"`.
- 400 expired code: `code: "code_expired"`; show resend/restart guidance.
- 400 exhausted challenge: `code: "code_locked"`; require a new code, subject to send/email-wide limits.
- 429 rate limit: generic detail, integer `retry_after` seconds, matching Retry-After header; show a disabled resend/countdown until allowed. Do not retry mutations automatically.
- 503 mail delivery failure: `code: "email_unavailable"`; allow deliberate retry and explain mail was not confirmed sent.
- 403 missing/invalid CSRF, missing/unverified session or a security-setting challenge used from another/no session. Preserve the existing CSRF-specific retry path.

Frontend adds an email-code screen shared across all purposes, countdown/status, resend using the current ID, expired/exhausted/delivery/rate-limit errors, a safe back/cancel path and account security settings. Keep signup/login secrets out of the code screen and erase password fields after submission. Never show account details or claim sign-in before a login-code response actually establishes the session. Losing focus/refresh must not restore an account during an unfinished challenge. After canceling a security-setting challenge, restore current account details without changing its preference.

## Email delivery

The default development transport writes messages into private container storage, not Git/application logs. Tests use Django's in-memory mailbox. Real delivery uses explicit SMTP configuration and a verified sender; credentials go only into ignored local configuration, never chat/Git/frontend environment variables. The owner may use a dedicated Gmail account with 2-Step Verification and an App Password for prototype testing; app-password availability/provider quotas apply. Require encrypted SMTP (STARTTLS or implicit TLS), verified certificates and a connection timeout. Do not add an insecure or paid fallback.

Technical basis: [OWASP code/token expiry, single-use and rate-limit guidance](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html), [Django email transports](https://docs.djangoproject.com/en/5.2/topics/email/).
