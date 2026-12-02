import { afterEach, describe, expect, it, vi } from 'vitest';
import { NetworkError } from './api';
import { getMe, getSavedUser, loginWithGoogle, logout } from './auth';

const user = { email: 'ana@example.com', name: 'Ana Souza', picture: '' };
const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

const respond = (status: number, body?: unknown) =>
  fetchMock.mockResolvedValueOnce(new Response(body ? JSON.stringify(body) : null, { status }));

afterEach(() => {
  fetchMock.mockReset();
  localStorage.clear();
});

describe('auth service', () => {
  it('getMe returns the user and sends cookies', async () => {
    respond(200, user);
    await expect(getMe()).resolves.toEqual(user);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/auth\/me$/),
      expect.objectContaining({ credentials: 'include' }),
    );
  });

  it('getMe returns null when not logged in', async () => {
    respond(401);
    await expect(getMe()).resolves.toBeNull();
  });

  it('getMe gives up on a hanging connection instead of waiting forever', async () => {
    respond(200, user);
    await getMe();
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ signal: expect.any(AbortSignal) });
  });

  it('getMe throws on server errors', async () => {
    respond(503);
    await expect(getMe()).rejects.toThrow();
  });

  it('loginWithGoogle posts the credential', async () => {
    respond(200, user);
    await expect(loginWithGoogle('google-jwt')).resolves.toEqual(user);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit & { body: string }];
    expect(url).toMatch(/\/auth\/google$/);
    expect(init).toMatchObject({ method: 'POST', credentials: 'include' });
    expect(JSON.parse(init.body)).toEqual({ credential: 'google-jwt' });
  });

  it('loginWithGoogle throws when the API rejects', async () => {
    respond(401);
    await expect(loginWithGoogle('forged')).rejects.toThrow();
  });

  it('logout throws when the API fails, so the session is not assumed gone', async () => {
    respond(500);
    await expect(logout()).rejects.toThrow();
  });

  it('logout posts with cookies', async () => {
    respond(204);
    await logout();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/auth\/logout$/),
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    );
  });

  it('getMe turns a network failure into a NetworkError', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(getMe()).rejects.toBeInstanceOf(NetworkError);
  });

  describe('last known user (for offline use)', () => {
    it('is saved when the session check succeeds', async () => {
      respond(200, user);
      await getMe();
      expect(getSavedUser()).toEqual(user);
    });

    it('is forgotten when the session is gone', async () => {
      respond(200, user);
      await getMe();
      respond(401);
      await getMe();
      expect(getSavedUser()).toBeNull();
    });

    it('is kept when the check fails for lack of network or a server error', async () => {
      respond(200, user);
      await getMe();
      fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
      await getMe().catch(() => {});
      respond(503);
      await getMe().catch(() => {});
      expect(getSavedUser()).toEqual(user);
    });

    it('is forgotten on logout', async () => {
      respond(200, user);
      await getMe();
      respond(204);
      await logout();
      expect(getSavedUser()).toBeNull();
    });
  });
});
