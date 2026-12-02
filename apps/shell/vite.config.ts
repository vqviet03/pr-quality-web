import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const api = process.env.PRQ_API ?? 'http://localhost:5080';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    cors: false, // Let the Runbox grant endpoint handle its own CORS preflights.
    // Same-origin in dev: session cookie + CSRF header, SSE and the Runbox preview all go through this proxy.
    proxy: { '/v1': { target: api, changeOrigin: false }, '/dev': { target: api, changeOrigin: false }, '/openapi': { target: api } },
  },
  preview: { cors: false, proxy: { '/v1': { target: api }, '/dev': { target: api } } },
  build: { outDir: 'dist', sourcemap: true, chunkSizeWarningLimit: 900 },
});
