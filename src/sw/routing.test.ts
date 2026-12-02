import { describe, expect, it } from 'vitest';
import { API_BASE } from '../services/api';
import { cacheName, isStaleCache, routeFor, shouldStore } from './routing';

const ORIGIN = 'https://notinha.example';
const route = (path: string, method = 'GET', mode = 'cors', origin = ORIGIN) =>
  routeFor(method, mode, new URL(path, origin), ORIGIN);

describe('service worker routing', () => {
  it.each([
    `${API_BASE}/auth/me`,
    `${API_BASE}/purchases?x=1`,
    `${API_BASE}/smart_list`,
    `${API_BASE}/invoice/upload_invoice`,
    API_BASE,
  ])('never touches the API: %s', (path) => {
    expect(route(path)).toBe('network');
  });

  it('never touches the API, not even when it is opened as a page (the receipt photo link)', () => {
    expect(route(`${API_BASE}/purchases/abc/photo`, 'GET', 'navigate')).toBe('network');
  });

  it('does not mistake an app route that merely starts with "api"', () => {
    expect(route('/apis')).toBe('network');
    expect(route('/apix', 'GET', 'navigate')).toBe('navigation');
  });

  it('leaves writes alone', () => {
    expect(route('/assets/index-abc.js', 'POST')).toBe('network');
  });

  it('leaves other origins alone (Google sign-in)', () => {
    expect(
      route('https://accounts.google.com/gsi/client', 'GET', 'no-cors', 'https://x.test'),
    ).toBe('network');
  });

  it('opening any app path is a navigation: network first, cached shell as fallback', () => {
    expect(route('/', 'GET', 'navigate')).toBe('navigation');
    expect(route('/purchases/123', 'GET', 'navigate')).toBe('navigation');
  });

  it('serves the built files, fonts and photos from the cache', () => {
    expect(route('/assets/index-abc.js')).toBe('static');
    expect(route('/assets/vendor-abc.js')).toBe('static');
    expect(route('/fonts/archivo-latin.woff2')).toBe('static');
    expect(route('/categories/photos/bread.webp')).toBe('static');
  });

  it('only keeps what the app ships: anything else goes to the network', () => {
    expect(route('/something.json')).toBe('network');
    expect(route('/assetsx/a.js')).toBe('network');
  });

  it('does not keep a host fallback page (HTML) or a redirected answer under a file URL', () => {
    const html = { ok: true, redirected: false, contentType: 'text/html; charset=utf-8' };
    expect(shouldStore({ ...html, contentType: 'application/javascript' })).toBe(true);
    expect(shouldStore({ ...html, contentType: null })).toBe(true);
    expect(shouldStore(html)).toBe(false);
    expect(shouldStore({ ...html, contentType: 'image/webp', redirected: true })).toBe(false);
    expect(shouldStore({ ...html, contentType: 'image/webp', ok: false })).toBe(false);
  });

  it('names the cache after the build and drops only older app caches', () => {
    const current = cacheName('v2');
    expect(current).not.toBe(cacheName('v1'));
    expect(isStaleCache(cacheName('v1'), current)).toBe(true);
    expect(isStaleCache(current, current)).toBe(false);
    expect(isStaleCache('someone-elses-cache', current)).toBe(false);
  });
});
