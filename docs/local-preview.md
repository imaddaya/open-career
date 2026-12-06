# Inspecting code and running the local backend

These instructions use the environment already configured on the owner's Windows laptop. A fresh checkout on another machine still needs private configuration and the reviewed container setup first.

## Read the code

In the installed Visual Studio Code application, choose **File > Open Folder**, select `C:\Users\HP\Desktop\projects\open-career`, and open it. The Explorer sidebar shows the project files; click a folder to expand it and a file to read it.

From PowerShell, this opens the same folder directly:

```powershell
code "C:\Users\HP\Desktop\projects\open-career"
```

- `backend/accounts/`: registration, sign-in/sign-out, user model, and account tests.
- `backend/config/`: Django settings and top-level API routes.
- `backend/health/`: service/database health checks and tests.
- `infra/compose.yaml`: local backend/database container configuration.
- `docs/`: requirements, architecture, API contracts, and progress.
- `frontend/`: planned, not created yet. Website screens will appear here when that feature work starts.

Useful entry points:

- [Project overview](../README.md)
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

## Start the existing backend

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

## Frontend status

The website/frontend has not been built. There is no frontend preview command, hosted website, or sign-in page yet. Publishing the source repository on GitHub does not run the application. When the frontend is implemented, update this guide with the verified start command and local preview address.

Private `.env`, database contents, uploads, and dependencies remain local and outside Git. Only source, reviewed configuration, synthetic tests, and documentation are published.
