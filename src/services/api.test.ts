import { afterEach, describe, expect, it, vi } from 'vitest';
import { API_BASE, request } from './api';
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

  it('serves the receipt photo link under the same prefix', () => {
    expect(API_BASE).toBe('/api');
    expect(photoUrl('abc')).toBe('/api/purchases/abc/photo');
  });
});
