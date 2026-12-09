# Inspecting code and running the local website

These instructions use the environment already configured on the owner's Windows laptop. A fresh checkout on another machine still needs private configuration and the reviewed container setup first.

## Read the code

In the installed Visual Studio Code application, choose **File > Open Folder**, select `C:\Users\HP\Desktop\projects\open-career`, and open it. The Explorer sidebar shows the project files; click a folder to expand it and a file to read it.

From PowerShell, this opens the same folder directly:

```powershell
code "C:\Users\HP\Desktop\projects\open-career"
```

- `backend/accounts/`: registration, sign-in/sign-out, user model, and account tests.
- `backend/profiles/`: private applicant profile model, validation, owner-only API and tests.
- `backend/cvs/`: private CV metadata/storage, file operations, cleanup and tests.
- `backend/config/`: Django settings and top-level API routes.
- `backend/health/`: service/database health checks and tests.
- `infra/compose.yaml`: local backend/database container configuration.
- `docs/`: requirements, architecture, API contracts, and progress.
- `frontend/`: website screens, account API client, styles and frontend tests.

Useful entry points:

- [Project overview](../README.md)
- [Account screen](../frontend/app/account-screen.tsx)
- [Private profile screen](../frontend/app/profile-screen.tsx)
- [Private CV screen](../frontend/app/cv-screen.tsx)
- [Account API client](../frontend/lib/accounts.ts)
- [Account endpoints](../backend/accounts/views.py)
- [Account model](../backend/accounts/models.py)
- [Account tests](../backend/accounts/tests.py)
- [API contract](api/accounts.md)
- [Development services](../infra/compose.yaml)

You can also read published files through GitHub's Code tab. GitHub shows pushed commits, not uncommitted local edits. A local commit saves history on this laptop; a separate push sends it to GitHub. Routine local commits do not publish automatically.

To inspect local changes and recent history without changing anything:

```powershell
git status
git log --oneline -5
```

## Start the account website on the configured laptop

Open Docker Desktop and wait for its engine. Run from `C:\Users\HP\Desktop\projects\open-career`. These commands use already built images and the existing private integration configuration/database; they do not download/install Windows packages. A fresh checkout needs the separate setup described in [the integration guide](integration/accounts-local.md).

```powershell
docker compose --env-file .env.auth-integration -p open-career-auth-integration -f infra/compose.yaml -f infra/compose.auth-integration.yaml up -d --wait --wait-timeout 60 backend

docker compose -p open-career-frontend -f frontend/compose.yaml -f frontend/compose.integration.yaml up -d --wait --wait-timeout 60 frontend
```

Check the first command succeeds before running the second.

The commands above select private local-file email. The owner approved real SMTP on 2026-12-08; to preserve that mode when restarting the configured laptop's backend, explicitly load both ignored files instead:

```powershell
docker compose --env-file .env.auth-integration --env-file .env.smtp -p open-career-auth-integration -f infra/compose.yaml -f infra/compose.auth-integration.yaml up -d --wait --wait-timeout 60 backend
```

That mode sends real mail when forms request codes. Use only a mailbox you control for testing; see [sender setup](email-setup.md). Then open:

- [Open Career website](http://127.0.0.1:3100/): the actual registration/sign-in/account interface. Use `127.0.0.1`, not `localhost`, for this integration origin.
- [Integration backend readiness](http://127.0.0.1:8100/api/health/ready/): JSON `{"status":"ready"}` with HTTP 200 when the backend can query its separate database.
- [Current account through the frontend](http://127.0.0.1:3100/api/v1/accounts/me/): own-account JSON after login; HTTP 403 while signed out is expected.

The backend is an API, not a second website or an admin dashboard. Its root 404 and signed-out current-account 403 are expected. The original backend-only stack uses port 8000 and is not needed for this preview.

## Try the website yourself

1. Default local-file mode sends no real mail: use a synthetic email and ask the integration chat to retrieve only that test recipient's private local message. There is no public inbox/debug-code route. For a real mailbox, complete [sender setup](email-setup.md) and coordinate SMTP activation first; a real address alone does not enable delivery.
2. Choose Create an account, fill the form and request the signup code. Enter its six digits within 30 minutes. Successful confirmation creates the verified account and returns to sign-in; it does not sign you in automatically.
3. Sign in with the password, then the new login code. New accounts have login codes enabled by default. A code request alone must not show private account details. Resend replaces the previous code/ID and is subject to cooldown and send limits.
4. In Your account, inspect login-code settings. Enabling/disabling requires your current password and a fresh email confirmation; canceling must leave the current preference unchanged.
5. Refresh: the same signed-in account should return. Sign out and refresh again: private account details should be gone. Check zoom, a narrow/mobile layout, Tab navigation/focus, labels and errors; report confusing or clipped controls.

After signing in, choose **View private applicant profile**, then **Edit profile**. Headline, location, about you, portfolio URL and GitHub URL are optional. **Save profile** stores changed values; an empty field clears its saved value. **Cancel edits** restores saved values without writing. Links are stored without importing content. Your profile is private to your account; it is not published on GitHub or exposed to other users.

Profile verification on 2026-12-09 passed 95 backend tests in each settings mode, 165 frontend tests, type/lint/both builds, forwarded API ownership/CSRF checks and browser save/cancel/reload/validation/clear/two-account checks. A deliberate backend outage retained the unsaved draft and a manual retry saved it after restart. A 390x844 layout and keyboard focus smoke check passed. Only synthetic fixtures were used and removed; these checks are not a full accessibility, load or production-security audit.

For CV files, choose **Manage private CV** from your signed-in account. Select a synthetic PDF up to 5 MiB, then **Upload CV**. Selection alone sends nothing. Download saves an attachment; the website does not render or analyze it. Replacement and deletion require explicit confirmation; cancel leaves the current CV unchanged. After an uncertain error, **Refresh CV status** before another explicit action. Files stay in the private local volume, outside GitHub. See [CV rules](api/private-cv.md) and [storage cleanup/limits](private-cv-storage.md); basic PDF checks do not establish malware safety.

The current CV milestone passed 122 backend tests in each settings mode, 216 frontend tests, types/lint/both builds and actual forwarded file/permission checks. Browser selection/size/format/upload/download/persistence, confirmation/cancellation, two-account privacy, mobile focus/layout and unavailable-service retry checks passed. Final replace/delete confirmation clicks were not run in the browser; component and real HTTP tests cover those completed operations. Generated files/download and exact synthetic fixture accounts/CVs were cleaned; owner files/accounts/passwords were untouched. The preview remains running and signed out.

For password recovery, choose **Forgot password?** from sign-in, request a reset code for an account/mailbox you control, then enter that code and a new 15–128-character password twice. A successful reset returns to sign-in and invalidates old sessions; sign in explicitly using the new password and any enabled login code. Keep all codes/passwords in the website/mailbox, not chat. Automated checks change only synthetic fixture passwords. See [the recovery contract](api/password-recovery.md) for expiry, resend, unknown-account wording and failure behavior.

Signup/login code entry, restoration, cancellation, logout, basic keyboard focus and a 390x844 code screen were smoke-tested on 2026-12-08. Separate real HTTP sessions through the frontend additionally verified expiry/replacement/cooldown, protected preference changes, account isolation, cookies, token rotation and security failures. The latest password/recovery milestone passed 77 backend and 97 frontend tests. These checks use local email files; Gmail accepted one owner-approved SMTP transport test, and the owner confirmed receipt. The owner reported successful real signup/code entry. Forgot-password request/reset forms, cancellation, keyboard focus and mobile overflow passed browser smoke checks; real reset-code/new-password submission remains owner-manual acceptance. They do not establish load capacity, complete accessibility coverage or production readiness. Jobs, CVs, recruiter access, AI and public-launch hardening remain future work.

The preview is intentionally left running for the owner's test. When finished, stop only these named services (or ask the integration chat to stop the preview):

```powershell
docker compose -p open-career-frontend -f frontend/compose.yaml -f frontend/compose.integration.yaml stop -t 10 frontend

docker compose --env-file .env.auth-integration -p open-career-auth-integration -f infra/compose.yaml -f infra/compose.auth-integration.yaml stop -t 10 backend db
```

This preserves database contents. Owner-created test accounts remain local; the automated checks remove only their own uniquely identified fixtures. Use the [frontend README](../frontend/README.md) for build/test commands and the [integration guide](integration/accounts-local.md) for network/cookie details. Rebuild the frontend image after source changes; these commands reuse the previously built image.

## Optional original backend-only environment

Open Docker Desktop and wait until its engine is running. Open PowerShell in the project folder, or select it with:

```powershell
Set-Location -LiteralPath 'C:\Users\HP\Desktop\projects\open-career'
```

Start only Open Career's services:

```powershell
docker compose --env-file .env -p open-career-dev -f infra/compose.yaml up -d --wait --wait-timeout 60 backend
```

Then open either address in a browser:

- [Backend liveness](http://127.0.0.1:8000/api/health/): HTTP 200 with `{"status":"ok"}` means the backend responds.
- [Database readiness](http://127.0.0.1:8000/api/health/ready/): HTTP 200 with `{"status":"ready"}` means its database query succeeds. HTTP 503 is not acceptable during normal startup; inspect only the project services with the commands below.

```powershell
docker compose --env-file .env -p open-career-dev -f infra/compose.yaml ps --all
docker compose --env-file .env -p open-career-dev -f infra/compose.yaml logs --tail 30 backend db
```

These endpoints show JSON, not website screens. The root address currently has no homepage. Sign-up and sign-in are POST APIs, so opening those routes in a browser's address bar does not submit an account form. The current-user endpoint returns 403 before sign-in; this is expected access protection. See the API contract for cookie/CSRF flow.

## Stop the services

```powershell
docker compose --env-file .env -p open-career-dev -f infra/compose.yaml stop -t 10 backend db
```

This stops the two project containers while preserving the local database for next time. It does not operate on old projects.

## Local code versus GitHub

For repeatable verification on the configured laptop, run `.\scripts\verify-local.ps1` from the repository root. See [local checks](local-checks.md) for prerequisites, exact coverage, stale-image refusal and limits. It does not send real mail or change your password.

The frontend was committed first on `codex/frontend-accounts` and reviewed/tested before local integration into `main`. A local commit is not automatically a push. GitHub remains at the last explicitly authorized push until the reviewed local commits are published. The local preview works independently of GitHub, and publishing source does not deploy the site.

Private `.env`, database contents, uploads, and dependencies remain local and outside Git. Only source, reviewed configuration, synthetic tests, and documentation are published.
