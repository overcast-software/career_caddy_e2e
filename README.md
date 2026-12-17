# career_caddy_e2e

Cypress canary for [Career Caddy](https://github.com/overcast-software/career_caddy).

## Purpose

Fires from the parent repo's `scripts/git-hooks/pre-push` against
whatever deployment `CYPRESS_BASE_URL` names, before any push to
`main`. Nonzero exit blocks the push so a broken staging state
can't escalate into a prod deploy.

This is **not** a unit-test substitute. It catches the class of
failure that unit + integration tests miss: reverse-proxy misroute,
missing migration on the live DB, dead container, expired cert,
caddy admin port silent failure. The 2026-06-10 caddy outage is
exactly the kind of thing this exists to surface.

## Run locally

There is no default target. Name the deployment via env:

```
npm ci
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
then on, `git push` to `main` runs the canary first against whatever
`CYPRESS_BASE_URL` names. With that variable unset the hook skips the
canary and says so. Bypass for one push with:

```
CC_SKIP_CANARY=1 git push
```

(Use sparingly — that's the "I know the target is red for an
unrelated reason and I need to ship anyway" escape hatch.)

## Smoke tiers

The `canary` (above) is the pre-push gate and stays narrow. The
**smoke** scripts are the post-deploy / demo-readiness suite — run after
every Deploy, on a 30-min schedule, and on demand via `make smoke` from
the parent repo. They are organized in tiers by what they need:

| Tier | npm script | Needs | Gating |
|------|------------|-------|--------|
| 1 — public | `smoke:tier1` | nothing | hard-fail |
| 2 — operator (MCP handshake) | `smoke:mcp` | `CC_API_TOKEN` | hard-fail (self-skips without token) |
| 2 — operator (authed API) | `smoke:tier2:api` | `CC_API_TOKEN` | hard-fail (self-skips without token) |
| 3 — adjacent | `smoke:tier3` | nothing | **warn-only**, never gates |

- **Tier 1** extends the canary: a shallow MCP 401-challenge, the api
  subdomain healthcheck, and a real SPA-boot check. Credential-free, so
  it remains the self-hoster contract.
- **Tier 2** is operator-only. `scripts/mcp-smoke.mjs` walks the full
  MCP `initialize → tools/list` handshake — the check that surfaces the
  2026-06-22 verify-flap outage (a 200 handshake then a 401 on the next
  call). It self-skips (exit 0) when `CC_API_TOKEN` is unset; the
  Cypress Tier 2 spec self-skips via `describe.skip`.
- **Tier 3** pings adjacent, non-cc resources (metabase; plane later).
  These are out of cc's repair lane — informational only, never fail a
  deploy. Run by the scheduled workflow's `adjacent` job with
  `continue-on-error`; not run by `make smoke`.

Env overrides (all `CYPRESS_*` map to `Cypress.env(...)`):
`CYPRESS_BASE_URL`, `CYPRESS_API_URL`, `CYPRESS_MCP_URL` /
`MCP_URL` (for the script), `CYPRESS_CC_API_TOKEN` / `CC_API_TOKEN`,
`CYPRESS_METABASE_URL`.

## Adding a spec

1. New file under `cypress/e2e/<topic>.cy.js`. Tier-1 specs are named
   `tier1_*.cy.js`, Tier-2 `tier2_*.cy.js`, Tier-3 `tier3_*.cy.js` so the
   `--spec` globs in `package.json` pick them up. The pre-push `canary`
   script stays pinned to `canary.cy.js` only — new tiers never widen the
   push gate.
2. One `describe` per topic; one `it` per failure mode you're
   pinning. Reference the incident in a leading comment.
3. Anything that needs auth gates itself on `CC_API_TOKEN`
   (`(token ? describe : describe.skip)`) so Tier 1 stays credential-free.
4. Prefer `cy.request` for pure API assertions and `cy.visit` for
   real-browser rendering. Use both when relevant. For non-HTTP or
   streaming handshakes (e.g. MCP), a standalone `scripts/*.mjs` is
   cleaner than a spec — see `scripts/mcp-smoke.mjs`.

## Conventions

- Cypress 13 + Node 20+.
- No Cypress Cloud, no commercial features — self-hosted only.
- Specs are JS (not TS) until the suite is big enough to justify the
  toolchain bump.
- Timeouts on the generous side because Ember boot + JSON:API
  round-trip is slower than a typical SPA.

## License

GPL-3.0 (matches the rest of Career Caddy).
