# Open Career

A full-stack career platform project built with Next.js, Django REST Framework and PostgreSQL. The application provides verified personal accounts, private profiles/CVs, salary-transparent job browsing and private application tracking.

**Next.js · React · TypeScript · Django · Django REST Framework · PostgreSQL · Docker Compose**

## Account and profile features

- Registration with email-code confirmation, password sign-in and optional login codes.
- Password recovery, session restoration, sign-out and protected security settings.
- Private profiles with a headline, location, introduction, portfolio URL and GitHub URL.
- One private PDF CV per account, with upload, download, replacement and deletion controls.
- Owner checks, CSRF protection and version checks on private data operations.

## Start locally

### Job workspace

After applying migrations, sign in and choose **Browse jobs & track applications**. Search by keywords, job location and work arrangement. Save a vacancy, record your stage and private notes, then return later to continue. Stale edits are rejected rather than overwriting another tab’s changes.

For local demonstration data only, run `python manage.py seed_demo_jobs` in the configured backend container. All three vacancies are explicitly fictional; their example salary ranges do not describe real employers. Saving a vacancy never applies to an employer.

![Job browsing and private application tracker with fictional data](docs/screenshots/jobs-tracker.png)

See the [job API and verification guide](docs/api/jobs.md) for filters, owner permissions and checks.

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

These captures show the actual frontend with synthetic demonstration data. Follow the numbered steps below, or start with the animated screen tour.

![Open Career account, profile and CV screen tour](docs/screenshots/walkthrough.gif)

### 1. Create a verified account

Choose **Create an account**, enter the account fields and request a signup code. In development, retrieve the code from the private local-file outbox using the [email setup guide](docs/email-setup.md). Confirm the code, then sign in. New accounts use login email codes by default.

![Create an Open Career account](docs/screenshots/02-registration.png)

Enter the six-digit code in the verification screen. After confirming signup, sign in with the password and the requested login code.

![Email-code confirmation screen](docs/screenshots/03-email-code.png)

### 2. Build a private applicant profile

From **Your account**, choose **View private applicant profile**, then **Edit profile**. Add a headline, location, introduction and links. **Save profile** stores the changes; **Cancel edits** restores the saved values.

![Editing a private applicant profile](docs/screenshots/05-profile-editor.png)

[View the saved profile screen](docs/screenshots/06-profile.png).

### 3. Manage a CV

Return to the account screen and choose **Manage private CV**. Select one PDF up to **5 MiB**, then upload it. Use the download, replacement and deletion controls to manage that account's current CV. Downloads are attachments; files are stored in a private project volume.

Choose a file, click **Upload CV**, then use **Download CV** to retrieve it. Replacing or deleting a saved file opens an explicit confirmation step.

![Choose a PDF and manage the current CV](docs/screenshots/cv-walkthrough.gif)

[View the CV controls at full size](docs/screenshots/08-private-cv.png).

### 4. Review account security

Open the login-code setting to enable or disable the extra email step. The change requires the current password and a confirmation code. Sign out when finished.

![Confirm a change to login email codes](docs/screenshots/09-security.png)

[Sign-in screen](docs/screenshots/01-sign-in.png) · [Account navigation](docs/screenshots/04-account.png)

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
