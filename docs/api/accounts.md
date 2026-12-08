# Personal account API v1

Status: implemented and checked locally on 2026-12-06; a frontend now consumes this v1 contract. Real local browser account flows and forwarded session/CSRF/two-account checks passed on 2026-12-08; see the [preview guide](../local-preview.md). No API field or endpoint change was required.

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
  "email_verified": false
}
```

The identifier is server-assigned. `email_verified` truthfully starts false and cannot be changed through these endpoints. No password/hash, Django privileges, groups, permissions, or another user's information is returned. Do not infer hiring permission from this representation.

## Endpoints

All paths end in `/`. JSON request fields outside the documented inputs are rejected. Mutations require `Content-Type: application/json` (logout does not inspect a body) and valid CSRF protection, including for anonymous requests.

| Method and path | Input | Successful response | Access |
| --- | --- | --- | --- |
| `GET /api/v1/auth/csrf/` | None | 200: `{"csrfToken":"<token>"}` and CSRF cookie | Public |
| `POST /api/v1/auth/register/` | `email`, `password`; optional `first_name`, `last_name` | 201: `{"user":{...}}` | Public, CSRF required; does not log in |
| `POST /api/v1/auth/login/` | `email`, `password` | 200: `{"user":{...},"csrfToken":"<fresh-token>"}` and session cookie | Public, CSRF required |
| `POST /api/v1/auth/logout/` | No required body | 204, empty body; current session cleared | CSRF required; idempotent |
| `GET /api/v1/accounts/me/` | None | 200: `{"user":{...}}` | Current active session only |

Input limits: email 254 characters, password 128 characters, names 150 characters each. Registration runs Django's configured minimum-length, common/numeric password, and similarity validators. Password whitespace is preserved. Django hashes passwords; no plaintext password is stored. Users created via public registration are not staff/superusers.

There is no user-list, arbitrary-user detail, profile editing, email/password change, or company access endpoint in this slice. `/me/` always uses the authenticated request user; a supplied `user_id` query does not select another account.

## Browser/session flow

1. Keep the site and API in the same origin. Fetch the CSRF endpoint with cookies enabled and retain its token in memory.
2. Send `X-CSRFToken` and cookies when registering or signing in. Registration is followed by an explicit sign-in.
3. Sign-in rotates Django's CSRF secret. Replace the old token with the fresh one returned in the sign-in response before later mutations, or fetch a new token from the CSRF endpoint.
4. Request `/accounts/me/` with cookies to restore the current signed-in identity.
5. Sign out using POST, cookies, and the current CSRF token. The old session cookie then fails authentication; other users' sessions are unaffected.

Session cookies are HttpOnly/SameSite=Lax; CSRF cookies use SameSite=Lax. Local HTTP uses Django's development cookie defaults. Cross-origin frontend development, trusted-origin configuration, HTTPS cookies, and deployment settings need an explicit reviewed setup; do not add wildcard CORS/origin settings to work around errors.

All account/CSRF responses use `Cache-Control: no-store`. Local registration sends no email; it does not claim email ownership has been verified.

## Errors

- 400 for malformed JSON, invalid fields/passwords, or duplicate email. Validation bodies are field-keyed arrays or a `detail`/`non_field_errors` error. Duplicate registration returns `{"email":["Unable to register with this email."]}`; a database uniqueness race returns the same response rather than exposing an exception.
- 400 for unknown email, inactive account, or wrong password during sign-in, always `{"detail":"Invalid email or password."}`. Malformed sign-in inputs can instead return field validation errors.
- 403 for missing/invalid CSRF or an untrusted Origin: `{"detail":"CSRF verification failed."}`. Login/register/logout are protected even before authentication.
- 403 for anonymous, signed-out, invalid-session, or deactivated-account access to `/me/`, following the existing REST Framework SessionAuthentication convention. Clients must not assume all missing-session responses are HTTP 401.
- 405 for unsupported methods. A JSON body is not guaranteed for method errors.
- 415 for non-JSON registration/sign-in input, after CSRF checks: `{"detail":"Use application/json."}`.

## Verification and deferred work

- Passed: 33 combined account/model/health tests, Django system checks, and migration drift check. PostgreSQL-backed tests exercised duplicate constraints, password validation, privilege injection rejection, CSRF, sign-in/out/session invalidation, deactivated users, and isolation between two accounts.
- Passed: real HTTP sign-up/sign-in/out for two synthetic users, real default password hashing, invalid credentials, CSRF rejection, private account separation, and fixture cleanup. Initial migrations applied to the previously empty project schema; no reset/fake migration was used. Both services stopped after testing.
- Frontend integration passed on 2026-12-08: real browser registration followed by explicit login, invalid credentials, account display, refresh/restoration and logout; actual Next.js forwarding with two isolated HTTP cookie jars, CSRF rotation/rejection, multiple Set-Cookie headers, uncached responses and isolated logout. Desktop/mobile and keyboard smoke inspections also ran. Synthetic test accounts were cleaned; this is not a full accessibility or production-security audit.
- Not implemented: email verification/delivery, password recovery/change, durable authentication rate limiting/abuse controls, recruiter/company permissions, and full applicant profiles/CVs. Basic local login permits an unverified email and duplicate registration can reveal address availability; email ownership and abuse/enumeration controls must be addressed before exposing registration publicly.
- Passing this slice does not establish production readiness, full applicant-data isolation, or performance under load. Those features require their own implementations and tests.

Technical basis: [Django custom users](https://docs.djangoproject.com/en/5.2/topics/auth/customizing/), [Django authentication](https://docs.djangoproject.com/en/5.2/topics/auth/default/), [CSRF guidance](https://docs.djangoproject.com/en/5.2/howto/csrf/), [REST Framework session authentication](https://www.django-rest-framework.org/api-guide/authentication/).
