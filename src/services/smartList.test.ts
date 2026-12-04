import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { smartList } from '../mocks/smartList';
import { clearSmartList, forgetSmartListCopy, getSmartList, setItemChecked } from './smartList';

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
const status = (code: number) => new Response(null, { status: code });
const offline = () => Promise.reject(new TypeError('Failed to fetch'));
const pending = () => localStorage.getItem('notinha:smart-list-pending');
const leite = async () => (await getSmartList()).items.find((i) => i.id === 'leite');

/** A first, online load (saves the copy); every later request goes to `then`. */
async function loaded(then: () => Promise<Response> = offline) {
  const fetch = vi.fn().mockResolvedValueOnce(ok(smartList)).mockImplementation(then);
  vi.stubGlobal('fetch', fetch);
  await getSmartList();
  return fetch;
}

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe('smart list service', () => {
  it('saves a copy and falls back to it without network', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(ok(smartList)).mockImplementation(offline),
    );
    expect((await getSmartList()).offline).toBeUndefined();
    const copy = await getSmartList();
    expect(copy.offline).toBe(true);
    expect(copy.items).toEqual(smartList.items);
  });

  it('uses the copy when the API is down (503)', async () => {
    await loaded(async () => status(503));
    expect((await getSmartList()).offline).toBe(true);
  });

  it('queues a check made offline, shows it on the copy and sends it later', async () => {
    const fetch = await loaded();
    await setItemChecked('leite', true); // offline: resolves anyway
    expect((await leite())?.checked).toBe(true);

    fetch.mockReset().mockResolvedValueOnce(status(204)).mockResolvedValueOnce(ok(smartList));
    await getSmartList();
    expect(fetch.mock.calls[0]?.[0]).toMatch(/\/smart_list\/items\/leite\/check$/);
    expect(fetch.mock.calls[0]?.[1]).toMatchObject({ method: 'POST' });
    expect(pending()).toBe('{}');
  });

  it('a newer tap replaces the queued one, so an old check is never replayed over it', async () => {
    const fetch = await loaded();
    await setItemChecked('leite', true); // offline
    fetch.mockReset().mockResolvedValue(status(204));
    await setItemChecked('leite', false); // back online
    expect(pending()).toBe('{}');
  });

  it('keeps a check sent online on the copy', async () => {
    await loaded(async () => status(204));
    await setItemChecked('leite', true);
    vi.stubGlobal('fetch', vi.fn().mockImplementation(offline));
    expect((await leite())?.checked).toBe(true);
  });

  it('forgets a check whose item left the list (404), but reports other errors', async () => {
    await loaded(async () => status(404));
    await expect(setItemChecked('leite', true)).resolves.toBeUndefined();
    expect(pending()).toBe('{}');

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(status(401)));
    await expect(setItemChecked('leite', true)).rejects.toMatchObject({ status: 401 });
    expect(pending()).toBe('{"leite":true}'); // sent again after logging in
  });

  it('gives up on a signal too weak to answer and uses the copy', async () => {
    await loaded();
    // The request hangs until the service's own time limit aborts it.
    vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort());
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init?: RequestInit) =>
        init?.signal?.aborted ? offline() : new Promise<Response>(() => {}),
      ),
    );
    expect((await getSmartList()).offline).toBe(true);
    vi.restoreAllMocks();
  });

  it('uses the copy when the answer is cut off midway', async () => {
    await loaded(async () => new Response('{"items":', { status: 200 }));
    expect((await getSmartList()).offline).toBe(true);
  });

  it('waits only once without signal: a failed resend goes straight to the copy', async () => {
    const fetch = await loaded();
    await setItemChecked('leite', true); // offline: queued
    fetch.mockClear();
    expect((await getSmartList()).offline).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('without a session the copy goes, but the queued checks stay for the next login', async () => {
    await loaded();
    await setItemChecked('leite', true);
    forgetSmartListCopy();
    expect(pending()).toBe('{"leite":true}');
    await expect(getSmartList()).rejects.toThrow();
  });

  it('rejects with no network and no copy', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(offline));
    await expect(getSmartList()).rejects.toThrow();
  });

  it('leaves nothing behind for the next user of the device', async () => {
    await loaded();
    await setItemChecked('leite', true);
    clearSmartList();
    expect(pending()).toBeNull();
    await expect(getSmartList()).rejects.toThrow();
  });
});
