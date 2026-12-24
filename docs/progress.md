# Open Career progress

## Completed milestones

### Job tracker release review - 24 December 2026

- Preserved independent stage/notes drafts and their original write versions when another tracking save refreshes the list. Added explicit discard controls for adopting newer saved values; real API stale-version checks remain enforced.
- PASSED: 131 backend tests in each settings mode, 223 frontend tests, type checks, lint and the production build. Two synthetic Chromium workflows covered lifecycle/mobile behavior and multi-record draft/conflict/discard behavior. npm/Python dependency audits reported zero known findings.
- Used the project's isolated Python 3.13.18, Node.js 24.23.0 and PostgreSQL 17.12 Docker environment. No owner account, CV, real employer record or external mail was changed. Source permissions, employer publishing, live email acceptance and production readiness remain separate from this local milestone.

### Job discovery and private application tracking

- Added paginated job browsing and keyword/location/arrangement/salary filters, with explicit salary-source, company-branch and remote-eligibility fields.
- Added saved vacancies, private stage/notes editing, owner/session guards, stale-version conflicts and concurrent-save protection.
- Added a responsive `/jobs` workspace and clearly fictional local demo seeding; no employer delivery or publishing API.
- Verified the locked CPython3.13/PostgreSQL17 backend and Node24.23 frontend, automated permission/concurrency/UI suites and a real synthetic Chromium workflow. See [contract and verification](api/jobs.md).

### Application foundation

- Django REST Framework backend, PostgreSQL storage and a Next.js/React/TypeScript frontend.
- Separate Docker Compose services, health endpoints and a local frontend/API integration guide.

### Personal accounts

- Signup with email-code verification, password sign-in and optional login email codes.
- Password recovery, session restoration, sign-out and protected security settings.
- Account validation, CSRF checks and automated account-flow tests.

### Private applicant profiles

- Optional headline, location, introduction, portfolio URL and GitHub URL.
- Profile editing, saving, clearing and cancellation with owner-scoped API access.

### Private PDF CV management

- One PDF up to 5 MiB per account, with upload, attachment download, replacement and deletion controls.
- Private file storage, owner/version checks and queued file cleanup.

### Project guides

- Setup and usage instructions in the [project README](../README.md) and [local integration guide](integration/accounts-local.md).
- API contracts for [accounts](api/accounts.md), [profiles](api/applicant-profile.md) and [private CVs](api/private-cv.md).
- Illustrated account, profile and CV instructions with nine frontend screenshots and animated screen tours.
- A reproducible [frontend screenshot script](../scripts/readme-visuals.mjs) using synthetic demonstration data.
- Production frontend build and the complete screenshot walkthrough passed in the capture workflow.

## Verification references

- [Frontend tests and commands](../frontend/README.md)
- [Local verification guide](local-checks.md)
- [Combined verification script](../scripts/verify-local.ps1)
- [Private CV storage guide](private-cv-storage.md)
