# Private CV files v1

Status: implemented and jointly checked on 2026-12-09 after owner-authorized parallel work. Backend passed 122 tests under each settings mode; frontend passed 216 tests, types/lint/both builds and image/source matching. Actual forwarded API tests cover completed file operations and isolation; browser checks cover selection/validation/upload/download/persistence/confirm-cancel/mobile and outage recovery. Final replacement/deletion confirmation clicks were not performed in the browser; completed operations are covered by real HTTP and component tests. See [progress](../progress.md) and [storage operations/limits](../private-cv-storage.md). Account/profile session and CSRF rules apply. This is a local milestone, not public-upload readiness.

## Scope and storage

- One current CV per verified active personal account. Upload, download, replace and delete; no public/list/arbitrary-user routes, extraction, inline PDF preview, AI, remote fetching or email. Profile fields and account identity/security are unchanged.
- PDF only, 1 through 5,242,880 bytes (5 MiB). Client checks extension/size; server checks extension, declared MIME (`application/pdf` or `application/octet-stream`), PDF header and end marker. These are basic format checks, not proof of a well-formed or malware-free PDF. Content is untrusted; do not execute, render or parse it in this slice. Downloads are attachments with `application/octet-stream`, `nosniff`, no-store and no frame embedding. No antivirus/content disarm is claimed; public-launch upload hardening remains deferred.
- A dedicated Compose-owned private CV volume outside source/Git; no MEDIA_URL or static serving. Storage keys are server-generated UUIDs, never user paths. Display filename is sanitized to ASCII letters/digits/spaces/dot/underscore/hyphen, max 120 characters, ending `.pdf`; unsafe path components/control characters cannot select storage locations. Never expose storage keys/paths (the public version ID is independent of filesystem paths), raw PDF bytes in JSON/logs, or profile metadata in static HTML.
- Replacement removes the previous current file after the database commit. Delete removes current metadata and schedules its file removal after commit. Failed filesystem deletion stays in a durable private cleanup queue for retry; it cannot be downloaded through the API. Account deletion uses the same queue. Failed new uploads must not erase the previous CV or leave an untracked persistent file. No automatic history/version archive, retention promise or backup erasure guarantee is included.

## Representation

`GET /api/v1/applicants/me/cv/` returns 200:

```json
{"user_id":1,"cv":null}
```

or:

```json
{"user_id":1,"cv":{"id":"aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee","filename":"My CV.pdf","size":1234,"uploaded_at":"2026-12-09T12:00:00Z"}}
```

Only the server assigns owner, version ID, size and timestamp. Blank GET creates no records/files. The client rejects owner mismatch or malformed metadata and discards stale responses after navigation/logout/account changes. GET ignores owner-selecting query parameters. No URL/path is returned.

## Requests and preconditions

- `PUT /api/v1/applicants/me/cv/`: multipart/form-data containing exactly one file part named `file`, no other fields/duplicates. Browser must generate Content-Type/boundary (do not set a JSON Content-Type). CSRF required. `X-Open-Career-User: <displayed account ID>` required, as an expected-session precondition, never a target selector. `X-Open-Career-CV: none` for the initial upload, or the displayed current CV UUID for replacement. Return 201 on first upload, 200 on replacement, with the full representation and a new UUID even if bytes match. Request body limited to 5 MiB plus 64 KiB overhead and file itself to 5 MiB. Do not retry automatically.
- `DELETE /api/v1/applicants/me/cv/`: CSRF plus expected-owner and displayed CV UUID headers required. No body. Return 200 `{"user_id":1,"cv":null}` only after successful metadata removal; cleanup queue handles filesystem retry. UI requires an explicit delete-confirmation step; cancellation sends no request. No matching CV gives 409 so an old page cannot delete a newer upload.
- `GET /api/v1/applicants/me/cv/download/`: verified session plus expected-owner and displayed CV UUID headers required, no CSRF token needed for read. Return 200 streamed original bytes as an attachment. Client uses an authenticated same-origin fetch, checks success/type before generating a temporary blob download, uses the displayed sanitized filename, and revokes the blob URL. Never navigate to a guessed storage/media URL or silently download another version/account. No inline embedding or external viewer. If storage is unavailable, return generic 503 JSON with no path; do not deliver an empty/corrupt pretend success.
- All methods require verified active sessions and no-store. No privilege/body owner fields or filename from another account is accepted. Mutations serialize per owner and recheck active/verified/password state before committing. Wrong/missing expected owner returns 403 before mutation or download. A missing/incorrect expected CV version returns 409 `{"detail":"Your CV changed. Refresh before trying again.","code":"cv_conflict"}`; refresh deliberately before retrying. An empty/missing current CV is represented only by null, never fabricated metadata.
- Missing/unverified/inactive/session-changed access: 403. CSRF failure: 403 `{"detail":"CSRF verification failed."}`. Invalid multipart/file: 400, with `file` arrays when applicable. Too large: 413 with `detail` and `code: "cv_too_large"`. Unsupported upload Content-Type: 415. Unsupported methods: 405. Generic storage failure: 503 with `code: "cv_unavailable"`. Old file remains current after unsuccessful validation/storage/database operations. No automatic write retry, even after an uncertain network failure: refresh metadata first to determine whether the write completed.

## Frontend acceptance

- Add a clear private CV entry from the signed-in account (may also link from profile). Show current identity, honest empty state or filename/size/time from GET, PDF/5 MiB rule, and a short note that files stay private and are not analyzed yet.
- File picker, explicit upload/replace, cancel selection without writing, download and explicit delete confirmation/cancel. Replacement clearly warns it replaces the current CV; require explicit confirmation before the request. Disable duplicate writes. Navigation/sign-out remain possible; ignore late handlers after unmount/account changes. No optimistic success.
- Preserve selected file on ordinary validation/network/CSRF errors; after uncertain mutation failure or conflict, require a metadata refresh before another write (keep selection). Clear all private state on session loss/owner mismatch, and never automatically replay an upload/delete after a session/token refresh. Suppress background metadata refresh during selection/confirmation/writes so it does not erase drafts or silently change the precondition.
- Reuse cookie/CSRF policy, owner prechecks and same-origin forwarding. File and draft state stay in memory only, never localStorage/IndexedDB/logs/URL or static output. Downloads use temporary blob URLs only; release them. Do not fetch external URLs or render PDF content.
- Cover blank/saved states, file validation, initial multipart/replace/delete preconditions and confirmations, cancellation, download bytes/headers/errors, stale owner/version/async results, field/general/network/CSRF errors, uncertain mutation refresh and auth/profile regression. Integration checks actual multipart forwarding, size/content/signature limits, two-user/session/version isolation, storage rollback/cleanup, browser file selection/download, keyboard/mobile and exact synthetic-fixture cleanup.

Security references: [OWASP upload guidance](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html) and [Django upload handlers](https://docs.djangoproject.com/en/5.2/ref/files/uploads/). Layered checks do not establish malware safety; use synthetic PDFs in this local milestone.
