import { API_BASE } from '../services/api';

/** What the service worker does with a request:
 *  - `network`: not touched, the browser handles it (the API, writes, other origins);
 *  - `navigation`: opening a page: network first, the cached `index.html` when there is no signal;
 *  - `static`: a built file, a font or a photo: cache first. */
export type Route = 'network' | 'navigation' | 'static';

export function routeFor(method: string, mode: string, url: URL, origin: string): Route {
  if (method !== 'GET' || url.origin !== origin) return 'network';
  // The API is never cached or answered from here: it holds the session and the user's data.
  // Checked before `navigate` on purpose: a link to the receipt photo opens as a page.
  if (url.pathname === API_BASE || url.pathname.startsWith(`${API_BASE}/`)) return 'network';
  return mode === 'navigate' ? 'navigation' : 'static';
}

const PREFIX = 'notinha-shell-';

/** One cache per build: a new deploy never mixes with the old files. */
export const cacheName = (version: string) => `${PREFIX}${version}`;

/** An app cache from an older build (to delete on activate); other caches are not ours. */
export const isStaleCache = (name: string, current: string) =>
  name.startsWith(PREFIX) && name !== current;
