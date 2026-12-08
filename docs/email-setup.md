# Local verification email setup

Current laptop status (2026-12-08): private sender configuration and encrypted Gmail authentication checked successfully. Owner explicitly approved SMTP activation and confirmed receipt of the transport test, then reported successful real signup/code entry. Password recovery is implemented and checked with synthetic accounts/local mail; real reset-code entry and a new password remain owner-manual acceptance. Sender values belong only in ignored `.env.smtp`; the tracked `.env.smtp.example` must stay blank. Default commands without the SMTP file still select local-file delivery.

Open Career stays on the laptop. To reach a real mailbox, a mail provider must transport the message over the network; this is email delivery, not a hosted application/runtime. SMTP is the standard connection method. An HTTP email API is another option, but is not needed here and no new API/library/cost is introduced.

## Private local development mode

The default `EMAIL_DELIVERY_MODE=file` writes messages only to the backend's private `/var/open-career/outbox` directory in its Compose-owned `email-outbox` volume. It sends nothing externally and does not print codes in app logs or API responses. Automated tests override this with Django's in-memory mailbox. The outbox is outside Git and is not exposed by a browser route.

Use this mode for synthetic tests. A successful local file write does not establish real email delivery. Old email files remain private local development data until deliberately cleaned; they are not automatically published or uploaded.

## Sender account versus recipient

The SMTP account is the address the application sends FROM. A separate project mailbox is recommended. Each user supplies their own receiving address on signup/login; those recipient addresses do not belong in SMTP settings. Never use the account's normal password in this project or paste an App Password into chat.

For the prototype, a dedicated Gmail account can provide SMTP without buying a domain. Google account eligibility, sending limits, spam filtering, and App Password availability still apply. This is not a recommendation to use a personal Gmail mailbox as the eventual public product's delivery service.

1. Create/use a dedicated Gmail mailbox under your control.
2. Enable [Google 2-Step Verification](https://myaccount.google.com/security).
3. Create an App Password named Open Career at [Google App Passwords](https://myaccount.google.com/apppasswords). Some account/security configurations do not support this feature; if unavailable, stop and choose another reviewed free provider rather than weakening Google security settings. See [Google's instructions](https://support.google.com/mail/answer/185833?hl=en).
4. In VS Code open ignored `.env.smtp` in the repository root. Fill `EMAIL_HOST_USER` with that Gmail address, `EMAIL_HOST_PASSWORD` with its generated App Password (without display grouping spaces), and `DEFAULT_FROM_EMAIL` with the same sender address. The tracked `.env.smtp.example` has placeholders only.
5. Keep `EMAIL_DELIVERY_MODE=file` until the implementation's local tests pass and integration coordinates the real-mail test. Tell the integration chat only that the file is saved; do not copy its values into chat, screenshots, issues, handoffs or Git.

The prepared settings use `smtp.gmail.com`, port 587, `EMAIL_USE_TLS=true`, `EMAIL_USE_SSL=false`, and a 10-second timeout. Exactly one encrypted SMTP mode is required; missing credentials/sender or insecure SMTP configuration is rejected. The implementation does not disable certificate checks or fall back to unencrypted delivery. [Google SMTP details](https://developers.google.com/workspace/gmail/imap/imap-smtp), [Django email settings](https://docs.djangoproject.com/en/5.2/ref/settings/#email-use-tls).

## Activating real mail after local acceptance

Integration loads the original private integration credentials and the separate SMTP file explicitly; `.env.smtp` is not automatically discovered by Compose. Keep it out of the frontend container.

```powershell
docker compose --env-file .env.auth-integration --env-file .env.smtp -p open-career-auth-integration -f infra/compose.yaml -f infra/compose.auth-integration.yaml up -d --wait --wait-timeout 60 backend
```

Set `EMAIL_DELIVERY_MODE=smtp` only after the three private sender fields are complete and real mail testing is intended. The frontend command/network is unchanged. Default commands without `.env.smtp` stay in local-file mode. Review only setting presence/status, never print the resolved Compose configuration or container environment with real credentials loaded.

First real testing should use a mailbox controlled by the owner. Request the code from the website, read it in that mailbox (including spam), and enter it in the form. A provider accepting a message does not prove inbox delivery. Check delays, rejected credentials, provider quota, bounces and sender identity before any wider use. No third-party outreach, bulk mail, paid plan or public deployment is authorized by setting up this local prototype.

## Code/security behavior

- Signup codes are mandatory, six digits, single-use and valid for 30 minutes by the server clock. A resend changes the ID/code and invalidates previous versions.
- Cooldown, per-email/network send limits, wrong-code budgets and password-login limits are durable database records. The local frontend proxy shares the network/IP budget; per-email budgets are separate. Deployment proxy/IP trust needs its own review.
- Signup is pending until proof succeeds; no active account reserves an address merely because someone entered it. Pending password hashes and codes are never returned in JSON. Repeat pending signup invalidates the previous attempt and cannot silently activate the earlier password.
- Email codes are enabled for login by default. Changing that preference needs the current password and a fresh, purpose/session-bound code; emails identify whether enabling or disabling was requested. Verification does not automatically log in a new signup.
- SMTP failure is a controlled 503; an existing valid code is preserved if its replacement could not be confirmed sent. The UI must not claim email verification or login succeeded on a delivery failure.
- Existing registered-email responses have the same registration shape and do not change credentials/send another signup message. Synchronous SMTP timing is still a potential enumeration side channel; do not claim full public-launch enumeration protection.

Temporary challenge/rate records can be reviewed/pruned after 24 hours with the integration command prefix in [the connection guide](integration/accounts-local.md):

```powershell
# Count only; does not delete anything.
python manage.py prune_auth_challenges
# Deliberately remove only matching stale auth records; never user accounts.
python manage.py prune_auth_challenges --execute
```

Run these inside the backend container, not with a global Windows Python installation. No scheduler or broad Docker cleanup is introduced. Before public launch, further review password recovery, delivery reliability, account abuse/enumeration, retention execution, accessibility, rate-limit capacity and deployment security. Email codes alone are not phishing-resistant authentication.
