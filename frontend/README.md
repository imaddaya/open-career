# Open Career frontend

Local personal-account interface: signup email verification, explicit sign-in with optional email codes, session restoration, current-account/security settings, sign-out, [forgot-password email reset](../docs/api/password-recovery.md), a [private applicant profile](../docs/api/applicant-profile.md), and [private PDF CV controls](../docs/api/private-cv.md). Email-code behavior follows [flow v2](../docs/api/email-verification.md). CVs support one current file up to 5 MiB, explicit replacement/deletion confirmation, and authenticated attachment download. Selected files stay in memory; uncertain writes require metadata refresh before another explicit action. No PDF preview, extraction or AI analysis is implemented. CV screens await combined browser/API acceptance; mock tests do not establish backend storage isolation or production readiness. Recruiter access and jobs remain deferred.

## Isolated commands

Run from the repository root with Docker Desktop available. Dependencies and generated files stay inside the project image/container; no host Node installation is needed.

```powershell
docker compose -p open-career-frontend -f frontend/compose.yaml build frontend
docker compose -p open-career-frontend -f frontend/compose.yaml run --rm --no-deps frontend npm test
docker compose -p open-career-frontend -f frontend/compose.yaml run --rm --no-deps frontend npm run typecheck
docker compose -p open-career-frontend -f frontend/compose.yaml run --rm --no-deps frontend npm run lint
docker compose -p open-career-frontend -f frontend/compose.yaml run --rm --no-deps frontend npm run build
docker compose -p open-career-frontend -f frontend/compose.yaml up -d frontend
docker compose -p open-career-frontend -f frontend/compose.yaml stop frontend
```

Browser: `http://127.0.0.1:3100`. Check port availability before starting. The default stack has **no API forwarding**. It displays a connection/service failure when session restoration cannot reach the backend; it never substitutes mock authentication.

## Optional local backend connection

Follow the committed [integration guide](../docs/integration/accounts-local.md). Integration owns backend startup/shutdown, migrations and synthetic test cleanup. Start this frontend mode only during its coordinated live-test window; do not start or modify that backend yourself.

```powershell
docker compose -p open-career-frontend -f frontend/compose.yaml -f frontend/compose.integration.yaml config --quiet
docker compose -p open-career-frontend -f frontend/compose.yaml -f frontend/compose.integration.yaml up -d frontend
docker compose -p open-career-frontend -f frontend/compose.yaml -f frontend/compose.integration.yaml stop frontend
```

The optional override sets server-only `OPEN_CAREER_API_ORIGIN=http://backend:8000` and joins the existing `open-career-auth-integration_frontend-api` network plus the frontend's own network. It never joins PostgreSQL's private network. The target is restricted to that exact reviewed value; unset disables forwarding and any other value fails configuration. No browser-supplied target, wildcard trust, CORS change, or Origin rewriting is introduced.

Next.js [external rewrites](https://nextjs.org/docs/app/api-reference/config/next-config-js/rewrites) proxy only `/api/v1/:path*`; `skipTrailingSlashRedirect` preserves the API's trailing slash. Cookies, Origin, CSRF headers, response status, no-store and Set-Cookie behavior must be verified against the real backend before reporting live success. [allowedDevOrigins](https://nextjs.org/docs/app/api-reference/config/next-config-js/allowedDevOrigins) adds only `127.0.0.1` for development assets (Next matches hostname only); Django enforces the exact browser origin including port. Use `http://127.0.0.1:3100`, not `localhost`.

The environment is read when Next loads its configuration. Production rewrites are resolved at build time: provide the reviewed value during `npm run build` as well. For the Docker `production` target, pass `--build-arg OPEN_CAREER_API_ORIGIN=http://backend:8000`; omitting it packages the default disconnected mode. The supplied optional Compose mode runs the local development server; it is not a production deployment.

Source is copied into the image. Rebuild after changes. Use the `production` Docker target to package a production build; this is not a deployment setup. Compose limits the single service to 2 GiB RAM, 2 CPUs and 256 processes. Node's JavaScript heap limit is 1536 MiB. Run checks sequentially on this laptop. No backend or database is started by this Compose file. No telemetry, remote fonts, external images or analytics are used.

## Authentication behavior

- Requests use relative `/api/v1/.../` paths, same-origin cookies and `cache: no-store`. [Flow v2](../docs/api/email-verification.md) replaces the original signup/login transitions; unchanged session/CSRF rules remain in [account API v1](../docs/api/accounts.md).
- Signup requests a challenge, not a user/session. After confirming its six-digit emailed code, the user explicitly signs in. New accounts default to login email codes enabled; the UI displays only the server-returned setting.
- Signup password rules are visible and linked to the password input's accessible description: 15–128 characters, spaces/passphrases allowed, no forced uppercase/number/symbol mix. Native `minLength`/`maxLength` and a signup-only submit guard check length; the server rejects common, all-numeric and personal-similarity passwords. Login and security confirmation keep accepting existing shorter passwords. Paste/autofill, whitespace and clearing on submission are preserved; no strength-check service is used.
- Login HTTP 202 shows the shared code screen without account details. Only a final verified response establishes the displayed identity. Verified accounts with login codes disabled may sign in directly with HTTP 200.
- Changing the login-code preference requires the current password and a separate `login_setting` code. The preference updates only from the successful verification response. Canceling restores the server's current account; it does not change the preference.
- Forgot password requests an email-only `password_reset` challenge using generic active-account wording. Its code is submitted with a new 15–128-character password to `reset-password`, never `verify-email`. Confirmation is compared exactly in the browser and never sent to the API; a mismatch causes no request. The same accessible password guidance is reused, including a reminder not to reuse the current password. The server owns common/numeric/similarity/reuse checks and session invalidation.
- Reset success returns to explicit normal login without displaying an account or changing the login-code preference. `notification_sent: false` still means the password was reset: the UI explains the notice failure and does not retry. A true value means the provider accepted the change notice, not that it reached the inbox. The client drops its old in-memory CSRF token so a later explicit login obtains a fresh one.
- Password whitespace and leading-zero codes are preserved. Password/code fields clear on submission, including errors. Challenges, codes and CSRF tokens are never saved in browser storage or logged; only current non-secret challenge metadata remains in component memory. Browser/password-manager autofill uses standard autocomplete hints.
- CSRF tokens stay in a client instance's memory. Both direct login and final login-code verification replace the old token. CSRF failures offer deliberate retry with a fresh token; missing-session authorization failures have separate wording. Mutations are never automatically repeated.
- The code screen displays countdowns from the server timestamps, labeled as a device-clock estimate. The server decides validity; a local clock estimate alone does not prevent submission. Server-expired/locked challenges require resend/restart. Resend updates ID/times only after success; a failed delivery leaves the previous challenge selected. HTTP 429 disables retry/resend until its reported delay ends. Signing out remains possible after a code-request limit.
- Focus/history/visibility restoration is suspended during challenges, recovery requests, security-setting entry, and mutations. Stale session responses cannot overwrite an unfinished flow or newer identity. Signup/login passwords are absent from their code screen; reset code/new-password/confirmation fields are uncontrolled inputs cleared on submission and resend, including local mismatch and errors. Reload loses the in-memory challenge and checks only the server-authorized session; unfinished signup/login creates no session. Start again if signed out.
- Restoration starts with no private content. Logout immediately hides account details; a failed logout explicitly requires retry rather than claiming the server session has ended. Cancel is disabled while a mutation is in flight, so an in-flight final verification cannot be mistaken for a canceled request.
- Only documented returned account fields are displayed. No account data is fetched during server rendering or stored in a shared server cache. The route is dynamic; account/API fetches are uncached.

## Private applicant profile

The private-profile entry reads `/api/v1/applicants/me/` before displaying saved fields. Headline, chosen location, introduction, portfolio URL and GitHub URL are optional. Empty values stay visibly blank; no sample content, public profile, identity editing or linked-content import is added. Text is rendered as text; links allow only the contract's schemes/hosts and use safe external-anchor attributes. No URL is fetched or previewed by this UI.

The profile editor keeps drafts in component memory and sends only changed fields on explicit Save; a blank string clears a saved field. The server response supplies the displayed saved values/time. Cancel refetches current saved values, failures retain the full draft, and CSRF failures support a deliberate retry without assuming the session expired. Reads/saves precheck current identity and validate the response owner; profile PATCH additionally sends the coordinated `X-Open-Career-User` expected-session precondition, never a selectable user/body target. Session loss/owner mismatch discards private state and returns to sign-in. Editing/saving suppresses background restoration; identity changes, navigation and logout unmount previous drafts and ignore late responses. Account/security/recovery flows are unchanged.

## Reproducible dependencies

Exact direct versions are in `package.json`; `package-lock.json` records transitive versions and integrity hashes. Docker uses `npm ci --ignore-scripts` and an official Node 24.23.0 Debian image pinned to its Linux/amd64 manifest digest. No dependency lifecycle scripts are run. New platforms require review.

Version review on 2026-12-08 used npm package metadata plus [Next.js installation requirements](https://nextjs.org/docs/app/getting-started/installation), [Next.js support policy](https://nextjs.org/support-policy), [Next.js 16.5 release](https://nextjs.org/blog/next-16-5), and [Node 24.23.0 LTS release](https://nodejs.org/en/blog/release/v24.23.0). TypeScript 6.0.3 fits `typescript-eslint`'s `<6.1.0` peer requirement; the npm latest TypeScript 7 does not. React and React DOM use the same exact patch. Supported ESLint 10 uses TypeScript, React Hooks and Next plugins directly: the bundled `eslint-config-next` still includes plugins that declare support only through ESLint 9, which is now unsupported. Browser/manual checks cover layout and accessible form use in addition to lint and component tests.

Next.js has [announced security patches for 2026-12-15](https://nextjs.org/blog/upcoming-nextjs-security-release-december-2026). Review/update the lock and image checks when published, before any public exposure. A local build or clean audit does not establish production readiness.

Tests use only synthetic mocked data/codes. They verify protocol transitions, token rotation, replacement IDs, delivery/expiry/lock/rate-limit errors, cooldowns, secret-field clearing, cancellation and restoration races. Recovery adds purpose/result validation, confirmation mismatch, replacement reset IDs and successful reset despite notice failure. Tests do not send mail or expose the local outbox. New recovery browser/mail acceptance requires the separately managed integration backend and a coordinated test window. SMTP credentials belong only to ignored backend configuration and never this frontend.
