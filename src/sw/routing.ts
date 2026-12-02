import { API_BASE } from '../services/api';

/** What the service worker does with a request:
 *  - `network`: not touched, the browser handles it (the API, writes, other origins);
 *  - `navigation`: opening a page: network first, the cached `index.html` when there is no signal;
 *  - `static`: a built file, a font or a photo the app ships: cache first. */
export type Route = 'network' | 'navigation' | 'static';

export function routeFor(method: string, mode: string, url: URL, origin: string): Route {
  if (method !== 'GET' || url.origin !== origin) return 'network';
  // The API is never cached or answered from here: it holds the session and the user's data.
  // Checked before `navigate` on purpose: a link to the receipt photo opens as a page.
  if (url.pathname === API_BASE || url.pathname.startsWith(`${API_BASE}/`)) return 'network';
  if (mode === 'navigate') return 'navigation';
  return SHIPPED.some((dir) => url.pathname.startsWith(dir)) ? 'static' : 'network';
}

/** The folders of files the build ships (see the precache list in vite.config.ts). */
const SHIPPED = ['/assets/', '/fonts/', '/categories/'];

/** Keep only a plain successful file: not an error, not a redirect's answer, and not an HTML page, which
 *  is the host's SPA fallback standing in for a missing file (it would stick under that URL). */
export const shouldStore = (response: {
  ok: boolean;
  redirected: boolean;
  contentType: string | null;
}) => response.ok && !response.redirected && !response.contentType?.includes('text/html');

const PREFIX = 'notinha-shell-';

/** One cache per build: a new deploy never mixes with the old files. */
export const cacheName = (version: string) => `${PREFIX}${version}`;

/** An app cache from an older build (to delete on activate); other caches are not ours. */
export const isStaleCache = (name: string, current: string) =>
  name.startsWith(PREFIX) && name !== current;
