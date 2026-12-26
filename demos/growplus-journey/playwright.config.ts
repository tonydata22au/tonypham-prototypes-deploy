import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  testIgnore: 'cloud.spec.ts', // runs against wrangler: npm run e2e:cloud
  timeout: 90_000,
  workers: 2,
  reporter: [['list'], ['json', { outputFile: process.env.PW_JSON ?? 'test-results/results.json' }]],
  use: {
    baseURL: 'http://localhost:4321',
    channel: 'chrome', // system Google Chrome: real GPU rendering, no browser download needed
    viewport: { width: 1440, height: 900 },
  },
  webServer: { command: 'npm run build && npm run preview', url: 'http://localhost:4321', reuseExistingServer: true, timeout: 120_000 },
});
