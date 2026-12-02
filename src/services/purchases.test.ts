import { afterEach, describe, expect, it, vi } from 'vitest';
import { NetworkError } from './api';
import {
  ApiError,
  cancelUpload,
  getUploadJob,
  listPurchases,
  startUpload,
  UploadError,
  watchUpload,
} from './purchases';

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);
afterEach(() => fetchMock.mockReset());

const photo = new File(['jpeg'], 'nota.jpg', { type: 'image/jpeg' });

describe('listPurchases', () => {
  it('gives up on a hanging connection, but the upload (a long request) has no limit', async () => {
    fetchMock.mockResolvedValue(Response.json([]));
    await listPurchases();
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ signal: expect.any(AbortSignal) });
    await startUpload(photo).catch(() => {});
    expect((fetchMock.mock.calls[1]?.[1] as RequestInit).signal).toBeUndefined();
  });
});

describe('startUpload', () => {
  it('posts the photo as multipart with cookies and returns the job id', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ job_id: 'j1' }, { status: 202 }));
    await expect(startUpload(photo)).resolves.toBe('j1');
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/invoice\/upload_invoice$/);
    expect(init).toMatchObject({ method: 'POST', credentials: 'include' });
    expect((init.body as FormData).get('image')).toBe(photo);
  });

  it('names the purchase to replace when the receipt is read again', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ job_id: 'j1' }, { status: 202 }));
    fetchMock.mockResolvedValueOnce(Response.json({ job_id: 'j2' }, { status: 202 }));
    await startUpload(photo, undefined, 'p2');
    await startUpload(photo);
    const [again, plain] = fetchMock.mock.calls.map((c) => (c[1] as RequestInit).body as FormData);
    expect(again?.get('replace_purchase_id')).toBe('p2');
    expect(plain?.has('replace_purchase_id')).toBe(false);
  });

  it.each([401, 413, 503])('throws ApiError carrying the HTTP status %i', async (status) => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status }));
    await expect(startUpload(photo)).rejects.toMatchObject({ constructor: ApiError, status });
  });
});

describe('getUploadJob and cancelUpload', () => {
  it('reads the job; a 404 (unknown, expired or not yours) is undefined', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ status: 'processing', step: 'extract' }));
    await expect(getUploadJob('j 1')).resolves.toEqual({ status: 'processing', step: 'extract' });
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/invoice/jobs/j%201');
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 404 }));
    await expect(getUploadJob('j1')).resolves.toBeUndefined();
  });

  it('cancel posts to the cancel route and returns the resulting state', async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ status: 'done', step: 'save', purchase_id: 'p1' }),
    );
    await expect(cancelUpload('j1')).resolves.toMatchObject({ status: 'done', purchase_id: 'p1' });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/invoice/jobs/j1/cancel');
    expect(init.method).toBe('POST');
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 404 }));
    await expect(cancelUpload('j1')).resolves.toBeUndefined();
  });
});

describe('watchUpload', () => {
  const job = (status: string, extra: object = {}) =>
    Response.json({ status, step: 'extract', ...extra });
  const accepted = () => Response.json({ job_id: 'j1' }, { status: 202 });
  const opts = () => ({
    signal: new AbortController().signal,
    onJob: vi.fn(),
    onStep: vi.fn(),
    pollMs: 1,
  });

  it('polls until done: reports the job and each real step, resolves to the purchase id', async () => {
    fetchMock
      .mockResolvedValueOnce(accepted())
      .mockResolvedValueOnce(Response.json({ status: 'processing', step: 'extract' }))
      .mockResolvedValueOnce(Response.json({ status: 'processing', step: 'save' }))
      .mockResolvedValueOnce(job('done', { step: 'smart_list_check', purchase_id: 'p1' }));
    const o = opts();
    await expect(watchUpload(photo, o)).resolves.toBe('p1');
    expect(o.onJob).toHaveBeenCalledExactlyOnceWith('j1');
    expect(o.onStep.mock.calls.map(([step]) => step)).toEqual([
      'extract',
      'save',
      'smart_list_check',
    ]);
  });

  it.each(['unreadable', 'invalid', 'unavailable', 'unexpected'])(
    'a failed job rejects with its reason (%s)',
    async (reason) => {
      fetchMock.mockResolvedValueOnce(accepted()).mockResolvedValueOnce(job('failed', { reason }));
      await expect(watchUpload(photo, opts())).rejects.toMatchObject({
        constructor: UploadError,
        reason,
      });
    },
  );

  it('a reason this version does not know is an unexpected failure', async () => {
    fetchMock
      .mockResolvedValueOnce(accepted())
      .mockResolvedValueOnce(job('failed', { reason: 'brand_new_reason' }));
    await expect(watchUpload(photo, opts())).rejects.toMatchObject({ reason: 'unexpected' });
  });

  it('a duplicate carries the existing purchase', async () => {
    fetchMock
      .mockResolvedValueOnce(accepted())
      .mockResolvedValueOnce(job('failed', { reason: 'duplicate', purchase_id: 'p9' }));
    await expect(watchUpload(photo, opts())).rejects.toMatchObject({
      reason: 'duplicate',
      purchaseId: 'p9',
    });
  });

  it('an unknown or expired job is a failure of its own, not "check your connection"', async () => {
    fetchMock
      .mockResolvedValueOnce(accepted())
      .mockResolvedValueOnce(new Response(null, { status: 404 }));
    await expect(watchUpload(photo, opts())).rejects.toMatchObject({ reason: 'lost' });
  });

  it('gives up after the maximum time', async () => {
    fetchMock.mockResolvedValueOnce(accepted());
    fetchMock.mockImplementation(async () => job('processing'));
    await expect(watchUpload(photo, { ...opts(), maxWaitMs: 20 })).rejects.toMatchObject({
      reason: 'timeout',
    });
  });

  it('a few failed polls in a row are retried; the third one fails as a network error', async () => {
    fetchMock
      .mockResolvedValueOnce(accepted())
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(job('done', { purchase_id: 'p1' }));
    await expect(watchUpload(photo, opts())).resolves.toBe('p1');

    fetchMock.mockReset();
    fetchMock.mockResolvedValueOnce(accepted());
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(watchUpload(photo, opts())).rejects.toBeInstanceOf(NetworkError);
  });

  it('a 401 while polling is not retried', async () => {
    fetchMock
      .mockResolvedValueOnce(accepted())
      .mockResolvedValueOnce(new Response(null, { status: 401 }));
    await expect(watchUpload(photo, opts())).rejects.toMatchObject({ status: 401 });
  });

  it('stops polling when aborted', async () => {
    const controller = new AbortController();
    fetchMock.mockResolvedValueOnce(accepted());
    fetchMock.mockImplementation(async () => {
      controller.abort();
      return job('processing');
    });
    await expect(
      watchUpload(photo, { ...opts(), signal: controller.signal }),
    ).rejects.toBeDefined();
    const calls = fetchMock.mock.calls.length;
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(fetchMock.mock.calls.length).toBe(calls);
  });
});
