# Job discovery and private application tracking

Implemented for verified personal accounts. Session authentication, no-store responses and the existing CSRF endpoint remain unchanged. There is no public employer/recruiter publishing API.

## Discovery

`GET /api/v1/jobs/` returns `count`, `page` and up to 20 `results`. Filters: `q` (title/company/description), `location` (job location), `arrangement` (`onsite`, `hybrid`, `remote`), `currency`, `pay_period` (`hour`, `month`, `year`), `minimum_salary` and `page`. A salary minimum requires an explicit currency and pay period; no currency or annual/monthly conversions are inferred. Inactive and closed vacancies are omitted.

Vacancies include the actual company branch location separately from the job location, remote country/time-zone restrictions, required/optional skills, original source URL/ID and a salary range with currency, pay period and source. Publicly sourced real vacancies must be checked before importing; never invent a real employer’s salary. The explicit `seed_demo_jobs` management command creates only three fictional `example.test` vacancies, marked as demo in the API and UI. These are demonstration data, not open employment opportunities.

## Private tracking

- `GET /api/v1/applications/`: current account’s `user_id` and `applications`, each with nested vacancy details, stage, private notes, version and update timestamp.
- `POST /api/v1/applications/`: exactly `{"job_id":123}`. Creates a saved record (201), or returns the existing record (200). A unique owner/job constraint and an owner row lock make concurrent retries safe.
- `PATCH /api/v1/applications/<id>/`: `{"version":1,"stage":"applied","notes":"Own notes"}`. Stage and notes are optional; notes allow 2,000 characters. Version advances on save. Unknown fields and non-object payloads are rejected.
- `DELETE /api/v1/applications/<id>/`: `{"version":2}` removes only this private tracking record.

Mutations require `X-CSRFToken` plus `X-Open-Career-User` matching the displayed account ID. The session supplies ownership; submitted ownership fields cannot change it. Another owner’s IDs return 404. A stale version returns 409 without changing the saved record. Stages: saved, applied, interview, offer, rejected, withdrawn. Stages and notes are the applicant’s records rather than employer feedback. Saving or changing a stage never sends an application, CV or email to an employer. Archived vacancies remain in existing private tracking records.

Each tracker row keeps its own stage/notes draft and the version originally loaded for editing. Saving another row or refreshing the list cannot replace a dirty draft with newer server values or silently advance its write version. A newer saved record shows a notice; **Discard tracking edits** explicitly adopts the refreshed saved values. Stale saves remain rejected by the API.

## Verify

Run the normal Django checks, migrations and full test suite in the project’s locked CPython3.13/PostgreSQL17 Docker environment. Frontend tests require `NODE_ENV=test`; production builds use `NODE_ENV=production`. No dependencies were changed for this feature.

The portfolio verification used an independent database, outbox and synthetic verified user. `config.portfolio_settings` isolates cookies and permits only the loopback3121 frontend origin in addition to the existing integration host allowlist. It is a local verification settings module, not deployment configuration.

Verified: 131 PostgreSQL/Django tests; 222 frontend tests; TypeScript, ESLint and production build; real Chromium login → search → save → stage/notes → reload → remove, plus a390px layout and no page errors. The screenshot shows that actual synthetic workflow. No real employer posting, owner account, private CV, SMTP delivery or deployed environment was changed.

Release review on 24 December 2026: all 131 backend tests passed in each of the original and isolated portfolio settings, and all 223 frontend tests, type checks, lint and the production build passed. Two real Chromium workflows passed: the existing lifecycle/mobile flow and a two-record case verifying draft preservation, a real 409 stale-version rejection and explicit discard. Their synthetic tracking records were removed afterward. npm and Python dependency audits reported zero known findings; the backend package versions and frontend package/lock contents match the recorded environment. Python 3.13.18, Node.js 24.23.0 and PostgreSQL 17.12 were used in this project's isolated Docker services. No owner data or external email delivery was used.
