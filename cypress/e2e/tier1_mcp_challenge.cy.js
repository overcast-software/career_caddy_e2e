// Tier 1 — public MCP liveness (credential-free).
//
// The public MCP is served same-origin at the apex (careercaddy.online/mcp;
// the mcp.careercaddy.online subdomain was retired at the GCP cutover). It
// is auth-gated: every request needs a `Bearer jh_*` key. An
// unauthenticated request must come back 401 with a WWW-Authenticate
// challenge — that proves the server is mounted and the auth layer is
// wired, i.e. it's NOT a 502 (container down) or 404 (route gone).
//
// This is the SHALLOW check. The docker healthcheck already accepts a
// bare 401 as "up", which is exactly why it was blind to the 2026-06-22
// outage (a healthy 200 `initialize` followed by a 401 `tools/list`
// after a transient /me/ flap). Catching that class needs the full
// authenticated handshake — see scripts/mcp-smoke.mjs (Tier 2).

const mcpUrl = Cypress.env('MCP_URL') || 'https://careercaddy.online/mcp';

describe(`tier1 mcp liveness @ ${mcpUrl}`, () => {
  it('unauthenticated initialize returns a 401 auth challenge', () => {
    cy.request({
      url: mcpUrl,
      method: 'POST',
      failOnStatusCode: false,
      // The mcp Cloud Run service scales to zero, so the first request after an
      // idle period pays a cold start (JVM/uv boot + startup probe) that can far
      // exceed Cypress's 30s responseTimeout — the scheduled/deploy smoke hits it
      // cold and flakes. Wait out the cold start; a real outage (502/404) still
      // returns fast and fails the status assertion below.
      timeout: 120000,
      headers: { Accept: 'application/json, text/event-stream' },
      body: {
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-06-18',
          capabilities: {},
          clientInfo: { name: 'cc-canary', version: '1' },
        },
      },
    }).then((res) => {
      expect(res.status, 'unauth initialize → auth challenge').to.eq(401);
      expect(res.headers, 'WWW-Authenticate header present').to.have.property(
        'www-authenticate',
      );
    });
  });
});
