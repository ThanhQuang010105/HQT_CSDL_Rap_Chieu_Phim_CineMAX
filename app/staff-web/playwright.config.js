import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://127.0.0.1:5181';

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: !!process.env.CI,
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5181 --strictPort',
    url: baseURL,
    env: { CINEMAX_API_TARGET: process.env.CINEMAX_TEST_API ?? 'http://127.0.0.1:5090' },
  },
});
