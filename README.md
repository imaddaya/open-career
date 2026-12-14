# Open Career

A full-stack career platform project built with Next.js, Django REST Framework and PostgreSQL. The current application provides verified personal accounts, private applicant profiles and private PDF CV management.

**Next.js · React · TypeScript · Django · Django REST Framework · PostgreSQL · Docker Compose**

## Account and profile features

- Registration with email-code confirmation, password sign-in and optional login codes.
- Password recovery, session restoration, sign-out and protected security settings.
- Private profiles with a headline, location, introduction, portfolio URL and GitHub URL.
- One private PDF CV per account, with upload, download, replacement and deletion controls.
- Owner checks, CSRF protection and version checks on private data operations.

## Start locally

Install Git and Docker Desktop with Linux containers. Clone the repository:

```bash
git clone https://github.com/imaddaya/open-career.git
cd open-career
```

For a fresh checkout, follow the [local integration setup](docs/integration/accounts-local.md) to create private configuration, build the project images and apply migrations. Credentials stay in ignored local environment files. Use the private local-file outbox for development email.

With that configuration and the images prepared, start the backend and frontend from the repository root in PowerShell:

```powershell
docker compose --env-file .env.auth-integration -p open-career-auth-integration -f infra/compose.yaml -f infra/compose.auth-integration.yaml up -d --wait --wait-timeout 60 backend

docker compose -p open-career-frontend -f frontend/compose.yaml -f frontend/compose.integration.yaml up -d --wait --wait-timeout 60 frontend
```

Open **http://127.0.0.1:3100/**. The frontend forwards its relative API requests to Django. The integration backend readiness endpoint is **http://127.0.0.1:8100/api/health/ready/**.

## Try it step by step

### 1. Create a verified account

Choose **Create an account**, enter the account fields and request a signup code. In development, retrieve the code from the private local-file outbox using the [email setup guide](docs/email-setup.md). Confirm the code, then sign in. New accounts use login email codes by default.

### 2. Build a private applicant profile

From **Your account**, choose **View private applicant profile**, then **Edit profile**. Add a headline, location, introduction and links. **Save profile** stores the changes; **Cancel edits** restores the saved values.

### 3. Manage a CV

Return to the account screen and choose **Manage private CV**. Select one PDF up to **5 MiB**, then upload it. Use the download, replacement and deletion controls to manage that account's current CV. Downloads are attachments; files are stored in a private project volume.

### 4. Review account security

Open the login-code setting to enable or disable the extra email step. The change requires the current password and a confirmation code. Sign out when finished.

[Detailed preview guide](docs/local-preview.md) · [Account API](docs/api/accounts.md) · [Profile API](docs/api/applicant-profile.md) · [CV API](docs/api/private-cv.md)

## Development and verification

The repository includes Django/PostgreSQL tests and frontend component/client tests. See the [frontend guide](frontend/README.md), [integration guide](docs/integration/accounts-local.md) and [verification script](scripts/verify-local.ps1) for the commands and environment requirements.

| Directory | Purpose |
| --- | --- |
| `backend/accounts/` | Account, verification and recovery flows |
| `backend/profiles/` | Private applicant profiles |
| `backend/cvs/` | Private CV metadata, files and cleanup |
| `frontend/app/` | Account, profile and CV interfaces |
| `frontend/lib/` | Typed API clients and validation |
| `infra/` | Local backend/database containers |
| `docs/` | Setup, architecture and API contracts |

Read [AGENTS.md](AGENTS.md) for repository contribution rules. Product direction is recorded in [requirements](docs/requirements.md) and [architecture](docs/architecture.md).
