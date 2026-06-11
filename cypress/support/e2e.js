// Loaded automatically before every spec file.
//
// Hard-fail any spec that triggers an uncaught JS error in the
// app. Cypress's default is to fail too, but we make it explicit
// so the message is clear in CI logs.
Cypress.on('uncaught:exception', (err) => {
  // Returning false here would swallow the error. We want the
  // spec to fail, so just return undefined.
  console.error('Uncaught exception in app:', err.message);
});
