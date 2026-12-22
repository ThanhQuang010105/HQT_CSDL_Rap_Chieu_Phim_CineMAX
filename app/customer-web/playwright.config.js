import { defineConfig, devices } from '@playwright/test';
import { configEnv, portNumber } from './config-env.js';

const env = configEnv();
const port = portNumber(env.CINEMAX_TEST_PORT, 'CINEMAX_TEST_PORT');
const localURL = new URL(`http://${env.CINEMAX_TEST_HOST}`);
localURL.port = String(port);
const baseURL = env.CINEMAX_TEST_BASE_URL || localURL.origin;

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: !!process.env.CI,
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: env.CINEMAX_TEST_BASE_URL ? undefined : {
    command: 'npm run dev',
    url: baseURL,
    env: {
      CINEMAX_DEV_HOST: env.CINEMAX_TEST_HOST,
      CINEMAX_DEV_PORT: String(port),
      CINEMAX_API_TARGET: env.CINEMAX_TEST_API,
      R2__PublicUrl: env.CINEMAX_TEST_ASSET_URL,
    },
  },
});
