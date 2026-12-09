# Private local CV storage

The CV API uses the Compose project's `private-cvs` named volume mounted only into its backend at `/var/open-career/cvs`. There is no public media URL or host port for files. Backend code runs as the existing non-root `app` user; the image owns that directory. Stored filenames are independently generated UUIDs; user-supplied filenames are sanitized metadata only. See [the API contract](api/private-cv.md).

Uploads stage under the container's bounded 64 MiB `/tmp`, then validated files (at most 5 MiB each) are written with exclusive creation, private permissions and a flushed file before metadata commit. Owner-row locking plus displayed-version preconditions prevents stale/concurrent overwrites. A failed write or database save preserves the previous metadata/file; tests use temporary directories outside source and disposable PostgreSQL databases.

Replacement/deletion commits a durable `PendingCVDeletion` record with the metadata change. A post-commit callback tries physical deletion. Failures remain queued and are inaccessible through the API. Cascading account deletion uses the same path. Retry only the queued files in the configured integration environment:

```powershell
docker compose --env-file .env.auth-integration --env-file .env.smtp -p open-career-auth-integration -f infra/compose.yaml -f infra/compose.auth-integration.yaml exec -T backend python manage.py clean_cv_files
```

The command never prints filenames, paths, document content or account information. It refuses a queued storage ID still referenced by a current CV and exits nonzero when cleanup remains pending. It does not scan or remove unrelated volume contents. Do not prune volumes or delete the storage directory to fix a failure; restore this project's storage permissions/availability and retry.

No upload history or backup service is created. Successful normal replacement/delete removes its old file after commit; an I/O failure delays physical removal until retry. Database and filesystem transactions are separate: sudden host/process failure during new-file writing can leave an orphan file. Orphan reconciliation, backup/retention guarantees, antivirus/content disarm, storage quotas/rate limits, and public-launch review are deferred. Do not promise secure erasure from host disks/backups. All local automated tests use synthetic PDFs; accepting the PDF envelope is not full document validation or a malware scan.

The schema migration adds only the CV metadata and cleanup tables/FK, with no existing account/profile backfill. Apply migrations deliberately after review; service startup does not migrate automatically. Another checkout's database may not have this schema. Never point tests at an old project or copy actual CVs into source/Git.
