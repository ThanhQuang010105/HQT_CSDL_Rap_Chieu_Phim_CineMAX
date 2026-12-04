import { defineConfig } from 'vite';

const apiTarget = process.env.CINEMAX_API_TARGET || 'http://127.0.0.1:5090';

export default defineConfig({
  server: {
    port: 5174,
    strictPort: true,
    proxy: {
      '/api': apiTarget,
      '/hubs': { target: apiTarget, ws: true },
    },
  },
});
