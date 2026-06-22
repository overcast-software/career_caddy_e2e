// Tier 3 — adjacent resources (WARN-ONLY).
//
// These are NOT Career Caddy services and NOT in cc's repair lane:
//   - metabase.careercaddy.online is diycloud-owned (an external
//     Metabase instance pointed at cc_auto's Mongo over Tailscale).
//   - plane is roadmap, not deployed yet — add a spec here when it lands.
//
// A failure here is INFORMATIONAL: "an adjacent dashboard is down",
// never "the deploy is bad". Tier 3 must never gate a deploy. That is
// enforced at the runner level (continue-on-error in smoke.yml's
// `adjacent` job); these specs are never run by `make smoke` or the
// post-deploy step.

const metabaseUrl =
  Cypress.env('METABASE_URL') || 'https://metabase.careercaddy.online';

describe('tier3 adjacent (warn-only)', () => {
  it('metabase responds (up or redirecting to login)', () => {
    cy.request({
      url: metabaseUrl,
      failOnStatusCode: false,
      followRedirect: false,
    }).then((res) => {
      expect(res.status, 'metabase reachable').to.be.oneOf([
        200, 301, 302, 307, 308,
      ]);
    });
  });
});
