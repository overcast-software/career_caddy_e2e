// Tier 1 — API reachable at the apex (credential-free).
//
// The api.careercaddy.online subdomain was retired at the GCP cutover;
// the apex careercaddy.online now serves /api same-origin. This spec
// hits /api/v1/healthcheck/ on the apiUrl host directly (overridable via
// API_URL to target an alternate deployment).
//
// NOTE: with the dedicated api subdomain gone, against the default apex
// host this now exercises the same origin+path as canary.cy.js's
// healthcheck spec — a candidate to consolidate into canary. Kept for
// now so an API_URL override can still smoke an alternate host.

const apiUrl = Cypress.env('API_URL') || 'https://careercaddy.online';

describe(`tier1 api subdomain @ ${apiUrl}`, () => {
  it('GET /api/v1/healthcheck/ returns healthy', () => {
    cy.request(`${apiUrl}/api/v1/healthcheck/`).then((res) => {
      expect(res.status, 'status code').to.eq(200);
      expect(res.headers['content-type'], 'content-type').to.include(
        'application/json',
      );
      expect(res.body, 'healthy flag').to.have.property('healthy', true);
    });
  });
});
