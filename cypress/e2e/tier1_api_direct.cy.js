// Tier 1 — API on its own subdomain (credential-free).
//
// canary.cy.js hits /api/v1/healthcheck/ through the frontend origin
// (careercaddy.online proxies /api/* to the api container). This spec
// hits api.careercaddy.online DIRECTLY, so it catches a broken api
// subdomain — its own cert, its own Caddy site block — independently of
// the SPA proxy. Either path going dark would break a demo.

const apiUrl = Cypress.env('API_URL') || 'https://api.careercaddy.online';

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
