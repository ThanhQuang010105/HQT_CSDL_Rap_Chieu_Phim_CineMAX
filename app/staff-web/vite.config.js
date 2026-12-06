import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';

const apiTarget = process.env.CINEMAX_API_TARGET || 'http://127.0.0.1:5090';

export default defineConfig(({ mode }) => {
  const envDir = fileURLToPath(new URL('.', import.meta.url));
  const { R2__PublicUrl = '' } = loadEnv(mode, envDir, 'R2__PublicUrl');

  return {
    define: { 'import.meta.env.R2__PublicUrl': JSON.stringify(R2__PublicUrl) },
    server: {
      port: 5174,
      strictPort: true,
      proxy: {
        '/api': apiTarget,
        '/hubs': { target: apiTarget, ws: true },
      },
    },
  };
});
