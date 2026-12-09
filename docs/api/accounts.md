# Personal account API

Status: updated on 2026-12-08 for implemented [email verification flow v2](email-verification.md). That contract defines all challenge responses, limits and errors and takes precedence for signup/login/security settings. Local browser and forwarded API checks passed; the owner confirmed receipt of the SMTP transport test. See the [preview guide](../local-preview.md).

## Scope and ownership

- One personal identity, independent of employment. Start with the applicant account; future verified company memberships will grant hiring access separately. There is no public recruiter/staff toggle or mutually exclusive applicant/recruiter user type.
- `backend/accounts/` owns identity, registration, sessions, and current-user serialization. `backend/config/settings.py` selects `accounts.User` before the initial migration. Migrations/settings are integration-owned shared files until a feature handoff assigns them explicitly.
- This contract does not authorize changes to jobs, CVs, company memberships, or their permissions. A future frontend chat may consume it but must coordinate any contract change before implementation.

## Data contract

The custom user extends Django's AbstractUser, removes username, and uses a unique email address for login. Open Career trims and lowercases the entire address; a database lower-email unique constraint also prevents mixed-case duplicates created outside the API. Provider-specific aliases (such as plus addresses) are not merged.

The public account representation contains exactly:

```json
{
  "id": 1,
  "email": "applicant@example.com",
  "first_name": "Sam",
  "last_name": "",
  "email_verified": true,
  "login_email_code_enabled": true
}
```

The identifier is server-assigned. Signup creates a user only after email proof succeeds. Verification and login-code preferences cannot be supplied through registration; changing the preference requires a password and fresh emailed confirmation. No password/hash, Django privileges, groups, permissions, or another user's information is returned. Do not infer hiring permission from this representation.

## Endpoints

All paths end in `/`. JSON request fields outside the documented inputs are rejected. Mutations require `Content-Type: application/json` (logout does not inspect a body) and valid CSRF protection, including for anonymous requests.

| Method and path | Input | Successful response | Access |
| --- | --- | --- | --- |
| `GET /api/v1/auth/csrf/` | None | 200: `{"csrfToken":"<token>"}` and CSRF cookie | Public |
| `POST /api/v1/auth/register/` | `email`, `password`; optional `first_name`, `last_name` | 201: verification challenge; no user/session yet | Public, CSRF required |
| `POST /api/v1/auth/login/` | `email`, `password` | 202: verification challenge; or 200 user + fresh CSRF/session if verified and login codes disabled | Public, CSRF required |
| `POST /api/v1/auth/verify-email/` | `verification_id`, six-digit string `code` | 200: purpose-specific result in v2 contract | CSRF required; setting changes also require the bound session |
| `POST /api/v1/auth/resend-email/` | `verification_id` | 202: replacement challenge | CSRF required; setting changes also require the bound session |
| `POST /api/v1/accounts/login-email-code/` | Current `password`, boolean `enabled` | 202: setting-confirmation challenge | Verified active session and CSRF required |
| `POST /api/v1/auth/logout/` | No required body | 204, empty body; current session cleared | CSRF required; idempotent |
| `GET /api/v1/accounts/me/` | None | 200: `{"user":{...}}` | Current verified active session only |

Input limits: email 254 characters, signup password 15–128 characters, names 150 characters each. Registration rejects common passwords, entirely numeric passwords and passwords too similar to supplied names/email using Django's validators. Spaces and passphrases are allowed; there is no required uppercase/digit/symbol combination. Password whitespace is preserved. Login and security-setting confirmation accept existing passwords up to 128 characters without applying the new signup minimum. Django hashes passwords; no plaintext password is stored. Users created via public registration are not staff/superusers. Length-based guidance follows [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html); no password or account data is sent to an external strength-check service.

Forgot-password recovery is defined in [the recovery contract](password-recovery.md): POST `/api/v1/auth/forgot-password/` requests a 202 password_reset challenge; POST `/api/v1/auth/reset-password/` confirms the code plus a policy-compliant new password and returns reset status, without login. Requests, codes, resends, throttles and notifications use the existing private email transport. Successful reset invalidates existing sessions and old password-bound auth challenges; it preserves the login-code preference.

There is no user-list, arbitrary-user detail, authenticated email/password change, or company access endpoint in this slice. Optional private profile editing uses the separate [applicant profile endpoint](applicant-profile.md); it does not change this account representation or identity/security fields. `/me/` always uses the authenticated request user; a supplied `user_id` query does not select another account.

## Browser/session flow

1. Keep the site and API in the same origin. Fetch the CSRF endpoint with cookies enabled and retain its token in memory.
2. Send `X-CSRFToken` and cookies on mutations. Confirm the signup code, then sign in explicitly. A login challenge does not establish a session; confirm its code before displaying private account details.
3. Completed sign-in rotates Django's CSRF secret. Replace the old token with the fresh one returned in the direct-login or login-code response before later mutations, or fetch a new token from the CSRF endpoint.
4. Request `/accounts/me/` with cookies to restore the current signed-in identity.
5. Sign out using POST, cookies, and the current CSRF token. The old session cookie then fails authentication; other users' sessions are unaffected.

Session cookies are HttpOnly/SameSite=Lax; CSRF cookies use SameSite=Lax. Local HTTP uses Django's development cookie defaults. Cross-origin frontend development, trusted-origin configuration, HTTPS cookies, and deployment settings need an explicit reviewed setup; do not add wildcard CORS/origin settings to work around errors.

All account/CSRF responses use `Cache-Control: no-store`. Default local delivery writes email to private container storage. Real SMTP requires explicit private setup; see [email setup](../email-setup.md).

## Errors

- 400 for malformed JSON or invalid fields/passwords. Validation bodies are field-keyed arrays or a `detail`/`non_field_errors` error. Existing registered emails receive a challenge-shaped 201 without sending signup mail or changing the account. Synchronous delivery timing remains a potential enumeration side channel.
- 400 for invalid/replaced/used, expired or locked codes; 429 for send/guess limits; 503 for delivery failure. See v2 for machine-readable codes and retry rules.
- 400 for unknown email, inactive account, or wrong password during sign-in, always `{"detail":"Invalid email or password."}`. Malformed sign-in inputs can instead return field validation errors.
- 403 for missing/invalid CSRF or an untrusted Origin: `{"detail":"CSRF verification failed."}`. Login/register/logout are protected even before authentication.
- 403 for anonymous, signed-out, invalid-session, unverified or deactivated-account access to `/me/`, following the existing REST Framework SessionAuthentication convention. Clients must not assume all missing-session responses are HTTP 401.
- 405 for unsupported methods. A JSON body is not guaranteed for method errors.
- 415 for non-JSON registration/sign-in input, after CSRF checks: `{"detail":"Use application/json."}`.

## Verification and deferred work

- Passed: 33 combined account/model/health tests, Django system checks, and migration drift check. PostgreSQL-backed tests exercised duplicate constraints, password validation, privilege injection rejection, CSRF, sign-in/out/session invalidation, deactivated users, and isolation between two accounts.
- Passed: real HTTP sign-up/sign-in/out for two synthetic users, real default password hashing, invalid credentials, CSRF rejection, private account separation, and fixture cleanup. Initial migrations applied to the previously empty project schema; no reset/fake migration was used. Both services stopped after testing.
- Frontend integration passed on 2026-12-08: real browser registration followed by explicit login, invalid credentials, account display, refresh/restoration and logout; actual Next.js forwarding with two isolated HTTP cookie jars, CSRF rotation/rejection, multiple Set-Cookie headers, uncached responses and isolated logout. Desktop/mobile and keyboard smoke inspections also ran. Synthetic test accounts were cleaned; this is not a full accessibility or production-security audit.
- Email-code milestone: 60 backend tests under integration settings, 59 under original settings before the final transport-validation test, and 53 frontend tests passed. Actual forwarded signup, replacement/expiry/cooldown, login, session-bound setting changes, CSRF and two-account isolation checks passed. Browser signup/login code entry, restoration, cancellation and logout passed. These supersede the historical v1 flow above; [progress](../progress.md) records the evidence.
- Current password/recovery milestone: 77 backend and 97 frontend tests passed, along with type/lint/build and live forwarded recovery checks. Owner reported successful real signup/code entry. Independent browser checks cover password rules/native validation, recovery request/form/cancel, keyboard focus and mobile overflow; a real mailbox password-reset submission remains owner-manual acceptance. See [progress](../progress.md).
- Private profile milestone (2026-12-09): 95 backend tests in each settings mode and 165 frontend tests passed, with type/lint/both builds and combined browser/API ownership/error checks. Optional profile fields remain separate from account identity/security inputs.
- Still pending: real reset-mailbox acceptance, authenticated password/email change, public-launch abuse/enumeration review, recruiter/company permissions, and CV processing. SMTP authentication and owner-confirmed transport receipt do not establish all future mail delivery.
- Passing this slice does not establish production readiness, full applicant-data isolation, or performance under load. Those features require their own implementations and tests.

Technical basis: [Django custom users](https://docs.djangoproject.com/en/5.2/topics/auth/customizing/), [Django authentication](https://docs.djangoproject.com/en/5.2/topics/auth/default/), [CSRF guidance](https://docs.djangoproject.com/en/5.2/howto/csrf/), [REST Framework session authentication](https://www.django-rest-framework.org/api-guide/authentication/).
