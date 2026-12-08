# Repeatable local checks

From PowerShell in this repository:

```powershell
.\scripts\verify-local.ps1
```

The script uses the configured laptop's existing Docker/Git setup, private `.env.auth-integration`, integration database and project images. Start the existing [preview](local-preview.md) first. It uses PowerShell 5.1-compatible syntax and was executed using Codex's existing PowerShell 7.7.0 runtime; Windows PowerShell 5.1 execution has not been separately checked. No additional Windows package or global dependency is required in the tested environment.

- Checks both backend settings modes, Django configuration/migration drift, installed backend dependencies, frontend tests/types/lint and production builds with/without the integration API origin. Backend suites run sequentially in disposable `test_open_career_auth_integration`, using synthetic fixtures/in-memory test email. The script forces local-file email in one-off backend checks and never loads `.env.smtp` or changes the running backend's delivery mode.
- Frontend checks have no network, host ports, private environment files or source mounts. Before tests, a source guard compares the existing image's app/lib/tests inventory and configuration/dependency-input text with current source, normalizing Windows line endings, and checks its Node version. Missing, changed or extra source/test files make it refuse stale/incomplete images instead of reporting tests from old code as current. This is a correctness check, not a security sandbox for untrusted images/code; use only reviewed Open Career project images.
- Existing local images are required and pulls are explicitly disabled. The script does not install/build images, start/stop/recreate services, migrate the live database, reset owner accounts, send real mail, publish source or prune Docker resources. Temporary test containers/databases are removed normally after checks. Build output stays inside those disposable containers.
- Live read-only probes check the website, backend readiness and forwarded uncached CSRF bootstrap. A fresh anonymous current-account request must return 403; that expected denial is a passing privacy check. The script does not use browser cookies or print the CSRF value.
- Exit 0 means all requested checks passed; exit 1 means a check failed and later checks were not run. Fix the printed issue and rerun. Never treat a missing image/service or a skipped check as passed. Default execution requires the preview endpoints; a stopped preview must be started deliberately using the linked guide.

Fast environment/source-only inspection:

```powershell
.\scripts\verify-local.ps1 -PreflightOnly
```

This explicitly reports the remaining tests/builds/live probes as NOT RUN; it is not a full verification. `-FrontendImage` can select another already-reviewed local `open-career-frontend:<tag>` image, including integration-owned check images; images are never downloaded automatically.

Limits: full accessibility, browser credential entry, provider quotas/reliability, real mailbox reset acceptance, load capacity and public deployment security are separate checks. The owner asked to delegate automated testing on 2026-12-08; synthetic reset/password tests can run without changing the owner's password. Manual credential entry is not a prerequisite for these local checks to pass, and it must not be falsely reported as automated real-mail acceptance.
