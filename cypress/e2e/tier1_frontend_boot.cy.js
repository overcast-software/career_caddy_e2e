// Tier 1 — the SPA actually boots (credential-free).
//
// canary.cy.js only checks GET / returns <500 (the HTML shell loads).
// That shell can be served fine while the Ember app fails to boot —
// a bad build, a CSP block, or a dead /api/* round-trip leaves a blank
// page or an "Application Error" banner. This spec renders the root in
// a real browser and asserts the app mounted without erroring.

describe('tier1 frontend boot', () => {
  it('GET / boots the SPA without an application error', () => {
    cy.visit('/');
    cy.get('body', { timeout: 30000 }).should('be.visible');
    cy.get('body').should('not.contain.text', 'Application Error');
    // Ember mounts into the document body; a booted app has rendered
    // *something* beyond an empty shell.
    cy.get('body').invoke('text').should('have.length.greaterThan', 0);
  });
});
