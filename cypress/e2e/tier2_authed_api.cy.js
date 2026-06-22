// Tier 2 — authenticated API reachability (operator-only).
//
// Gated on CC_API_TOKEN: self-hosters without a key skip this entirely,
// so Tier 1 stays the credential-free contract.
//
// Probes GET /api/v1/me/ with the `Bearer jh_*` key — the EXACT call the
// public MCP's token verifier makes on every request. The 2026-06-22
// outage was a transient non-200 on this very endpoint cascading into a
// dropped MCP session. Guarding /me/ directly guards that dependency.
//
// We assert only the status (what the verifier cares about); we do NOT
// assert a body shape, to stay robust across serializer changes.

const apiUrl = Cypress.env('API_URL') || 'https://api.careercaddy.online';
const token = Cypress.env('CC_API_TOKEN');

(token ? describe : describe.skip)(`tier2 authed api @ ${apiUrl}`, () => {
  it('GET /api/v1/me/ returns 200 for a valid key', () => {
    cy.request({
      url: `${apiUrl}/api/v1/me/`,
      headers: { Authorization: `Bearer ${token}` },
    }).then((res) => {
      expect(res.status, '/me/ authed status').to.eq(200);
    });
  });
});
