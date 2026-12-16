import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => ({
  define: {
    'import.meta.env.R2__PublicUrl': JSON.stringify(
      loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)), 'R2__PublicUrl').R2__PublicUrl || ''),
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': 'http://127.0.0.1:5090',
      '/hubs': { target: 'http://127.0.0.1:5090', ws: true },
    },
  },
}));
