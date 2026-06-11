# career_caddy_e2e

Cypress prod canary for [Career Caddy](https://github.com/overcast-software/career_caddy).

## Purpose

After every Deploy succeeds, this suite runs against the public URL
and asserts that the user-visible surface is alive. If anything goes
red, the run exits nonzero — the deploy-cease layer reads that and
halts further rollouts.

This is **not** a unit-test substitute. It catches the class of
failure that unit + integration tests miss: reverse-proxy misroute,
missing migration on the live DB, dead container, expired cert,
caddy admin port silent failure. The 2026-06-10 caddy outage is
exactly the kind of thing this exists to surface.

## Run locally

```
npm ci
npm run canary
```

Defaults to `https://careercaddy.online`. Point at any other
deployment via env:

```
CYPRESS_BASE_URL=https://my.example.com npm run canary
```

Self-hosters: this works against any Career Caddy deployment. The
specs only depend on public routes (`/`, `/login`, `/docs`,
`/api/v1/healthcheck/`, `/api/v1/initialize/`) and rely on no demo
data or stored credentials.

## Run in CI

The parent repo's `.github/workflows/canary-prod.yml` triggers this
suite on `workflow_run` after `Deploy` completes successfully. The
workflow is opt-in: it skips cleanly when `secrets.PROD_BASE_URL`
is unset, so forks see no red CI for infra they don't own.

## Adding a spec

1. New file under `cypress/e2e/<topic>.cy.js`.
2. One `describe` per topic; one `it` per failure mode you're
   pinning. Reference the incident in a leading comment.
3. Public surface only. Anything that needs auth or fixtures belongs
   in a follow-on suite (not built yet).
4. Prefer `cy.request` for pure API assertions and `cy.visit` for
   real-browser rendering. Use both when relevant.

## Conventions

- Cypress 13 + Node 20+.
- No Cypress Cloud, no commercial features — self-hosted only.
- Specs are JS (not TS) until the suite is big enough to justify the
  toolchain bump.
- Timeouts on the generous side because Ember boot + JSON:API
  round-trip is slower than a typical SPA, and prod traffic
  sometimes hiccups.

## License

GPL-3.0 (matches the rest of Career Caddy).
