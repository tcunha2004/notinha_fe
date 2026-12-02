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

/** A weak signal doesn't fail, it hangs: reads that open a screen give up after this (`signal: giveUp()`),
 *  so the offline fallbacks get their turn. Not for long requests like the upload. */
export const giveUp = () => AbortSignal.timeout(8000);

/** fetch against our API, always sending the session cookie. A failed `fetch` is a TypeError and a
 *  `giveUp` time limit a TimeoutError: both mean no usable network. Other aborts (Cancelar) pass through. */
export const request = (path: string, init?: RequestInit) =>
  fetch(`${API_BASE}${path}`, { credentials: 'include', ...init }).catch((error: unknown) => {
    const noNetwork = error instanceof TypeError || (error as Error)?.name === 'TimeoutError';
    throw noNetwork ? new NetworkError() : error;
  });
