import { defineConfig } from '@playwright/test';

// Integration run against the local Pages Function: the built site and functions/ under `wrangler pages dev`.
// Each run starts with empty KV storage in .wrangler/e2e, so the tests see a known batch state.
export default defineConfig({
  testDir: 'e2e',
  testMatch: 'cloud.spec.ts',
  timeout: 90_000,
  workers: 1,
  reporter: [['list'], ['json', { outputFile: process.env.PW_JSON ?? 'test-results/cloud-results.json' }]],
  use: { baseURL: 'http://localhost:8789', channel: 'chrome', viewport: { width: 1440, height: 900 } },
  webServer: {
    command: 'rm -rf .wrangler/e2e && npm run build && npx wrangler pages dev --port 8789 --persist-to .wrangler/e2e',
    url: 'http://localhost:8789',
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
