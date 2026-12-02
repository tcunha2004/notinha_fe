/** Every API call goes to the frontend's own origin under this prefix; the host proxies it to the API
 * (vite.config.ts in dev/preview, a rewrite in production: see the README). Keep it in sync with the
 * `/api` proxy rules (and with any future service worker bypass). */
export const API_BASE = '/api';

/** The request never got an answer: no network (or the API's host is unreachable). Not an HTTP error. */
export class NetworkError extends Error {
  constructor() {
    super('Network error');
  }
}

/** fetch against our API, always sending the session cookie. A failed `fetch` is a TypeError;
 *  aborts and time limits (DOMException) pass through untouched. */
export const request = (path: string, init?: RequestInit) =>
  fetch(`${API_BASE}${path}`, { credentials: 'include', ...init }).catch((error: unknown) => {
    throw error instanceof TypeError ? new NetworkError() : error;
  });
