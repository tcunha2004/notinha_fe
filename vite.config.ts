import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { build, loadEnv, type Plugin } from 'vite';
import { configDefaults, defineConfig } from 'vitest/config';

// Same-origin API: the browser only calls /api, and dev/preview forward it to the API without the prefix
// (API routes have no /api). Cookies pass through, so the session cookie stays first-party.
// Keep '/api' in sync with API_BASE (src/services/api.ts).
const target = loadEnv('', process.cwd(), '').API_PROXY_TARGET || 'http://localhost:8000';
const proxy = {
  '/api': { target, changeOrigin: true, rewrite: (path: string) => path.replace(/^\/api/, '') },
};

/** Builds src/sw/sw.ts into dist/sw.js once the app is built, knowing which files it produced: those
 *  (plus index.html and the fonts) are what the worker keeps for offline. The build time names the cache.
 *  The worker is production-only: nothing registers it in dev. */
function serviceWorker(): Plugin {
  let outDir = 'dist';
  return {
    name: 'notinha-service-worker',
    apply: 'build',
    configResolved: (config) => void (outDir = config.build.outDir),
    async writeBundle(_, bundle) {
      const files = Object.keys(bundle).filter((file) => !file.endsWith('.map'));
      const fonts = readdirSync(join(outDir, 'fonts')).filter((file) => file.endsWith('.woff2'));
      const precache = ['index.html', ...files, ...fonts.map((font) => `fonts/${font}`)];
      await build({
        configFile: false,
        publicDir: false,
        logLevel: 'warn',
        define: {
          __PRECACHE__: JSON.stringify([...new Set(precache)].map((file) => `/${file}`)),
          __VERSION__: JSON.stringify(Date.now().toString(36)),
        },
        build: {
          outDir,
          emptyOutDir: false,
          lib: { entry: 'src/sw/sw.ts', formats: ['iife'], name: 'sw', fileName: () => 'sw.js' },
        },
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), serviceWorker()],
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
