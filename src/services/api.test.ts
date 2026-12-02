import { afterEach, describe, expect, it, vi } from 'vitest';
import { API_BASE, NetworkError, request } from './api';
import { photoUrl } from './purchases';

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);
afterEach(() => fetchMock.mockReset());

describe('API base path', () => {
  it('calls the API through the frontend origin, with the session cookie', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await request('/auth/me');
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/me',
      expect.objectContaining({ credentials: 'include' }),
    );
  });

  it('tells a network failure from an HTTP error', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(request('/purchases')).rejects.toBeInstanceOf(NetworkError);
    fetchMock.mockRejectedValueOnce(new DOMException('timed out', 'TimeoutError'));
    await expect(request('/purchases')).rejects.toBeInstanceOf(NetworkError); // a hanging weak signal
    const aborted = new DOMException('aborted', 'AbortError');
    fetchMock.mockRejectedValueOnce(aborted);
    await expect(request('/purchases')).rejects.toBe(aborted); // not offline: someone cancelled it
  });

  it('serves the receipt photo link under the same prefix', () => {
    expect(API_BASE).toBe('/api');
    expect(photoUrl('abc')).toBe('/api/purchases/abc/photo');
  });
});
