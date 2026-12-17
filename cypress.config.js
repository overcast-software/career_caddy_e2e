const { defineConfig } = require('cypress');

module.exports = defineConfig({
  e2e: {
    // No default target. The old staging deployment is gone, and a
    // hardcoded fallback would aim the canary at a host this project
    // does not control. Set CYPRESS_BASE_URL to choose the target.
    baseUrl: process.env.CYPRESS_BASE_URL || null,
    supportFile: 'cypress/support/e2e.js',
    specPattern: 'cypress/e2e/**/*.cy.{js,ts}',
    video: false,
    screenshotOnRunFailure: true,
    defaultCommandTimeout: 10000,
    requestTimeout: 15000,
    pageLoadTimeout: 30000,
    setupNodeEvents(on, config) {
      return config;
    },
  },
});
