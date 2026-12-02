/** Every API call goes to the frontend's own origin under this prefix; the host proxies it to the API
 * (vite.config.ts in dev/preview, a rewrite in production: see the README). Keep it in sync with the
 * `/api` proxy rules (and with any future service worker bypass). */
export const API_BASE = '/api';

/** fetch against our API, always sending the session cookie. */
export const request = (path: string, init?: RequestInit) =>
  fetch(`${API_BASE}${path}`, { credentials: 'include', ...init });
