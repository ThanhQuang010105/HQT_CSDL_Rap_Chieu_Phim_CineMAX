import { defineConfig } from 'vite';
import { configEnv, portNumber } from './config-env.js';

export default defineConfig(() => {
  const env = configEnv();
  const apiTarget = process.env.CINEMAX_API_TARGET || process.env.CINEMAX_TEST_API || env.CINEMAX_API_TARGET;
  return {
    define: { 'import.meta.env.R2__PublicUrl': JSON.stringify(env.R2__PublicUrl || '') },
    server: {
      host: env.CINEMAX_DEV_HOST,
      port: portNumber(env.CINEMAX_DEV_PORT, 'CINEMAX_DEV_PORT'),
      strictPort: true,
      proxy: {
        '/api': apiTarget,
        '/hubs': { target: apiTarget, ws: true },
      },
    },
  };
});
