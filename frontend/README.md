# Open Career frontend

Local personal-account interface: registration, explicit sign-in, session restoration, current-account details, and sign-out. Email verification/recovery, recruiter access, CVs and jobs are not implemented.

## Isolated commands

Run from the repository root with Docker Desktop available. Dependencies and generated files stay inside the project image/container; no host Node installation is needed.

```powershell
docker compose -p open-career-frontend -f frontend/compose.yaml build frontend
docker compose -p open-career-frontend -f frontend/compose.yaml run --rm --no-deps frontend npm test
docker compose -p open-career-frontend -f frontend/compose.yaml run --rm --no-deps frontend npm run typecheck
docker compose -p open-career-frontend -f frontend/compose.yaml run --rm --no-deps frontend npm run lint
docker compose -p open-career-frontend -f frontend/compose.yaml run --rm --no-deps frontend npm run build
docker compose -p open-career-frontend -f frontend/compose.yaml up -d frontend
docker compose -p open-career-frontend -f frontend/compose.yaml stop frontend
```

Browser: `http://127.0.0.1:3100`. Check port availability before starting. The default stack has **no API forwarding**. It displays a connection/service failure when session restoration cannot reach the backend; it never substitutes mock authentication. Live integration remains pending the integration chat's reviewed forwarding/network setup.

Source is copied into the image. Rebuild after changes. Use the `production` Docker target to package a production build; this is not a deployment setup. Compose limits the single service to 2 GiB RAM, 2 CPUs and 256 processes. Node's JavaScript heap limit is 1536 MiB. Run checks sequentially on this laptop. No backend or database is started by this Compose file. No telemetry, remote fonts, external images or analytics are used.

## Authentication behavior

- Requests use relative `/api/v1/.../` paths, same-origin cookies and `cache: no-store` according to [account API v1](../docs/api/accounts.md).
- CSRF tokens stay in a client instance's memory. Successful sign-in replaces the old token. CSRF failures offer a deliberate retry with a new token; mutations are never automatically repeated.
- Password values retain whitespace and are not stored in browser storage or logged. Browser/password-manager autofill uses standard autocomplete hints.
- Registration shows a confirmation followed by a separate sign-in form. It does not render the registration response as a signed-in session.
- Restoration starts with no private content. Refresh and returning focus recheck the current account. Stale responses cannot overwrite a newer identity. Logout immediately hides account details; a failed logout explicitly requires retry rather than claiming the server session has ended.
- Only documented returned account fields are displayed. No account data is fetched during server rendering or stored in a shared server cache. The route is dynamic; account/API fetches are uncached.

## Reproducible dependencies

Exact direct versions are in `package.json`; `package-lock.json` records transitive versions and integrity hashes. Docker uses `npm ci --ignore-scripts` and an official Node 24.23.0 Debian image pinned to its Linux/amd64 manifest digest. No dependency lifecycle scripts are run. New platforms require review.

Version review on 2026-12-08 used npm package metadata plus [Next.js installation requirements](https://nextjs.org/docs/app/getting-started/installation), [Next.js support policy](https://nextjs.org/support-policy), [Next.js 16.5 release](https://nextjs.org/blog/next-16-5), and [Node 24.23.0 LTS release](https://nodejs.org/en/blog/release/v24.23.0). TypeScript 6.0.3 fits `typescript-eslint`'s `<6.1.0` peer requirement; the npm latest TypeScript 7 does not. React and React DOM use the same exact patch. Supported ESLint 10 uses TypeScript, React Hooks and Next plugins directly: the bundled `eslint-config-next` still includes plugins that declare support only through ESLint 9, which is now unsupported. Browser/manual checks cover layout and accessible form use in addition to lint and component tests.

Next.js has [announced security patches for 2026-12-15](https://nextjs.org/blog/upcoming-nextjs-security-release-december-2026). Review/update the lock and image checks when published, before any public exposure. A local build or clean audit does not establish production readiness.

Tests use only synthetic mocked data. They verify client protocol behavior and UI transitions, not real server sessions, browser cookie forwarding, or backend isolation. Combined live tests require the separately managed integration backend and remain mandatory before this assignment is complete.
