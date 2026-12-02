import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { configDefaults, defineConfig } from 'vitest/config';

// Same-origin API: the browser only calls /api, and dev/preview forward it to the API without the prefix
// (API routes have no /api). Cookies pass through, so the session cookie stays first-party.
// Keep '/api' in sync with API_BASE (src/services/api.ts).
const target = loadEnv('', process.cwd(), '').API_PROXY_TARGET || 'http://localhost:8000';
const proxy = {
  '/api': { target, changeOrigin: true, rewrite: (path: string) => path.replace(/^\/api/, '') },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { proxy },
  preview: { proxy },
  build: {
    rolldownOptions: {
      output: {
        // Vendor code in its own chunk: it changes far less often than the app, so it stays cached.
        // No route-level lazy loading on purpose: the service worker (offline) must precache everything.
        codeSplitting: { groups: [{ name: 'vendor', test: /node_modules/ }] },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    exclude: [...configDefaults.exclude, '.worktrees/**'], // other branches' checkouts
  },
});
