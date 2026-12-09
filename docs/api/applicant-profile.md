# Private applicant profile v1

Status: implemented and jointly checked on 2026-12-09. The backend passed 95 tests in each settings mode, frontend passed 165 tests plus type/lint/both builds, and actual forwarded API/browser checks covered ownership, save/cancel, errors and mobile layout. See [progress](../progress.md) for evidence and limits. Existing [account](accounts.md) and session/CSRF rules apply. No public profile, CV upload, scraping, job matching or AI is included.

## Representation and inputs

All fields are optional; missing information stays blank. Profiles are private and do not grant hiring/company privileges. Identity email/names/security settings remain in the account API and are not editable through this endpoint.

```json
{
  "profile": {
    "user_id": 1,
    "headline": "",
    "location": "",
    "about": "",
    "portfolio_url": "",
    "github_url": "",
    "updated_at": null
  }
}
```

| Writable field | Meaning and maximum length |
| --- | --- |
| `headline` | Plain-text career headline, 160 characters |
| `location` | Plain-text location chosen by the applicant, 160 characters; no inferred geography |
| `about` | Plain-text introduction, 2,000 characters; preserve internal paragraphs |
| `portfolio_url` | Absolute HTTP/HTTPS link, 2,048 characters |
| `github_url` | Absolute HTTPS link on github.com or www.github.com, 2,048 characters |

Inputs must be JSON strings, not null/numbers/booleans/arrays/objects. Trim surrounding whitespace, preserve internal text, allow `""` to clear a field. URL fields must reject user/password credentials, unsupported schemes, backslashes and malformed URLs; GitHub host lookalikes are rejected. Store links only: neither server nor frontend fetches/imports/previews repository or portfolio content. Render plain text safely; never interpret profile text as HTML. External links use safe http(s) anchors with noreferrer/noopener when opened separately.

`user_id` is the authenticated owner's positive integer ID; `updated_at` is an ISO timestamp after a successful save, otherwise null. Both are server-owned and forbidden in write input. No profile ID/email/privilege flags or another user's information is returned. Clients must compare `user_id` with the displayed account's ID and discard mismatched/stale responses.

## Endpoint

Only `/api/v1/applicants/me/` is exposed:

- GET: verified active personal session required; 200 representation above. For an account without a saved profile, return blank fields and null timestamp without creating a database row. Do not fabricate/sample-fill profile content.
- PATCH: same verified active session plus JSON and valid CSRF required; accept one or more writable fields only. Return 200 full saved representation. Omitted fields remain unchanged; blank strings clear them. Reject an empty object and unknown/client-owned fields with 400. First valid save creates only the current owner's profile; concurrent partial saves must preserve disjoint fields without duplicate profiles.
- PATCH also requires `X-Open-Career-User: <displayed account ID>`. This is an expected-session identity precondition, never a selectable target. A missing/mismatched value returns generic 403 before any save. It prevents an editor opened as A from writing B if another tab switches account cookies between the client precheck/CSRF bootstrap and mutation. GET still checks response `user_id`; never include `user_id` in the body. Clients clear private state on this session failure and do not retry the write automatically.
- No list, arbitrary-user detail, POST/PUT/DELETE or public-profile endpoint. A query `user_id` cannot change the target. No public username/profile discovery is added.

All responses are `Cache-Control: no-store`, including errors. Missing/unverified/inactive sessions return 403 with the existing session-auth convention; a CSRF failure returns 403 `{"detail":"CSRF verification failed."}`. Malformed/invalid values return 400 field arrays; unknown/empty input returns detail. Non-JSON writes return 415 after CSRF; unsupported methods return 405. No automatic mutation retry. Client-supplied staff/company/user/verification fields are never accepted.

## Frontend acceptance

- Add a clear private-profile entry from the signed-in account. Read the endpoint before displaying/editing saved values; preserve existing authentication/security/recovery flows and display the current identity. All five fields stay optional with labels/limits/help text and an honest blank state.
- Support loading/retry, view/edit, explicit Save, cancel without saving, field/server/network/CSRF errors, and return to the account. Preserve the unsaved draft when a save fails. Show saved values/timestamp only from a successful server response; no optimistic success or fabricated content.
- Keep data in component memory; do not put profile drafts in browser storage, logs, URL query parameters or server-rendered/static HTML. Ignore late responses after cancel/navigation/logout/identity change. Suppress background restoration while editing/saving so it cannot erase drafts or reveal another account; handle session loss by clearing private state and returning to sign-in without retrying a write automatically.
- Use the existing same-origin forwarding/CSRF client and current session. Never submit a target user ID or use the profile endpoint to edit account privileges/identity. Reject response owner mismatch; never show a late response from a previous identity.
- Tests must cover blank/saved views, partial save/clear/cancel, validation/errors/retry, request body/CSRF/owner checks, expired/missing sessions, stale async results, HTML-like text rendering and unaffected auth/recovery. Integration will verify the combined service, database ownership, keyboard/mobile layout and synthetic-fixture cleanup.

## Local implementation boundary

Backend owns a separate `profiles` Django app with one optional profile row per account, additive schema migration, validation and verified-owner permissions. No signup backfill, existing-user/profile fabrication or real applicant data migration. Integration alone owns schema/contracts/shared docs/runtime/publication. Test only synthetic accounts/data; no external mail, new dependencies, host installation or remote runtime is required.
