# career_caddy_e2e

Cypress canary for [Career Caddy](https://github.com/overcast-software/career_caddy).

## Purpose

Fires from the parent repo's `scripts/git-hooks/pre-push` against
the staging deployment (`cc.dev` by default) before any push to
`main`. Nonzero exit blocks the push so a broken staging state
can't escalate into a prod deploy.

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

Defaults to `https://careercaddy.dev`. Point at any other
deployment via env:

```
CYPRESS_BASE_URL=http://localhost:4200 npm run canary
```

Self-hosters: works against any Career Caddy deployment. The specs
only depend on public routes (`/`, `/login`, `/docs`,
`/api/v1/healthcheck/`, `/api/v1/initialize/`) and rely on no demo
data or stored credentials.

## Use as a pre-push gate

From the parent repo, one-time:

```
make install-hooks
```

That wires `scripts/git-hooks/` as the active hooks directory. From
then on, `git push` to `main` runs the canary against cc.dev first.
Bypass for one push with:

```
CC_SKIP_CANARY=1 git push
```

(Use sparingly — that's the "I know cc.dev is red for an unrelated
reason and I need to ship anyway" escape hatch.)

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
  round-trip is slower than a typical SPA.

## License

GPL-3.0 (matches the rest of Career Caddy).
