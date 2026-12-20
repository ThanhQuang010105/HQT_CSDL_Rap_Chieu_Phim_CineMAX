import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const localEnv = loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)), 'CINEMAX_API_TARGET');
  const apiTarget = localEnv.CINEMAX_API_TARGET || process.env.CINEMAX_TEST_API || 'http://127.0.0.1:5090';
  return {
    define: {
      'import.meta.env.R2__PublicUrl': JSON.stringify(
        loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)), 'R2__PublicUrl').R2__PublicUrl || ''),
    },
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': apiTarget,
        '/hubs': { target: apiTarget, ws: true },
      },
    },
  };
});
