// Pre-push canary. Fires from `scripts/git-hooks/pre-push` against
// the deployment CYPRESS_BASE_URL names, before any push to main.
// Nonzero exit blocks the push so a broken staging state can't
// escalate into a prod deploy.
//
// Coverage today is intentionally narrow: prove the public surface
// is alive and the API is reachable through the reverse proxy. The
// caddy-misconfig regression on 2026-06-10 (admin :2019 dead, /api/*
// silently 301'd to apex) is exactly what specs 4 and 5 are here to
// catch.
//
// Grow this file as escapes happen. One spec per failure mode.

const baseUrl = Cypress.config('baseUrl');

describe(`prod canary @ ${baseUrl}`, () => {
  it('GET / responds without a 5xx', () => {
    cy.request({ url: '/', followRedirect: true }).then((res) => {
      expect(res.status, 'status code').to.be.lessThan(500);
    });
  });

  it('GET /login renders a login form', () => {
    cy.visit('/login');
    cy.get('input[type="password"]', { timeout: 15000 }).should('exist');
  });

  it('GET /docs renders documentation', () => {
    cy.visit('/docs');
    cy.get('body').should('be.visible');
    cy.get('body').should('not.contain.text', 'Application Error');
  });

  it('GET /api/v1/healthcheck/ returns ok', () => {
    cy.request('/api/v1/healthcheck/').then((res) => {
      expect(res.status, 'status code').to.eq(200);
      expect(res.headers['content-type'], 'content-type').to.include(
        'application/json',
      );
      // healthcheck returns {healthy, bootstrap_open, registration_open}
      expect(res.body, 'healthy flag').to.have.property('healthy', true);
    });
  });

  it('GET /api/v1/initialize/ reports initialization complete', () => {
    cy.request('/api/v1/initialize/').then((res) => {
      expect(res.status, 'status code').to.eq(200);
      // initialize returns {initialization_needed, status}; bootstrap_open
      // lives on /healthcheck/, not here.
      expect(res.body, 'init state').to.have.property(
        'initialization_needed',
        false,
      );
    });
  });
});
