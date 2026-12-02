import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build, loadEnv, type Plugin } from 'vite';
import { configDefaults, defineConfig } from 'vitest/config';

// Same-origin API: the browser only calls /api, and dev/preview forward it to the API without the prefix
// (API routes have no /api). Cookies pass through, so the session cookie stays first-party.
// Keep '/api' in sync with API_BASE (src/services/api.ts).
const target = loadEnv('', process.cwd(), '').API_PROXY_TARGET || 'http://localhost:8000';
const proxy = {
  '/api': { target, changeOrigin: true, rewrite: (path: string) => path.replace(/^\/api/, '') },
};

/** Files of a folder of `dist` (recursive) that the app ships and shows: [] when the folder isn't there. */
function shipped(outDir: string, dir: string, extensions: string[]): string[] {
  try {
    return readdirSync(join(outDir, dir), { recursive: true, encoding: 'utf8' })
      .filter((file) => extensions.some((extension) => file.endsWith(extension)))
      .map((file) => `${dir}/${file}`);
  } catch {
    return [];
  }
}

/** Builds src/sw/sw.ts into dist/sw.js once the app is built, knowing which files it produced: those, index.html,
 *  the fonts and the category photos/icons (the Lista Inteligente shows them offline) are what the worker keeps.
 *  The build time names the cache. The worker is production-only: nothing registers it in dev. */
function serviceWorker(): Plugin {
  let root = process.cwd();
  let outDir = 'dist';
  return {
    name: 'notinha-service-worker',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      outDir = resolve(root, config.build.outDir);
    },
    async writeBundle(_, bundle) {
      const files = Object.keys(bundle).filter((file) => !file.endsWith('.map'));
      const precache = [
        'index.html',
        ...files,
        ...shipped(outDir, 'fonts', ['.woff2']),
        ...shipped(outDir, 'categories', ['.webp', '.svg']),
      ];
      await build({
        root,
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
