import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  use: { baseURL: 'http://127.0.0.1:5182' },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5182 --strictPort',
    url: 'http://127.0.0.1:5182',
    env: {
      R2__PublicUrl: 'https://assets.cinemax.test',
      CINEMAX_API_TARGET: process.env.CINEMAX_TEST_API || 'http://127.0.0.1:5090',
    },
  },
});
