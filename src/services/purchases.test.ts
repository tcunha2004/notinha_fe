import { afterEach, describe, expect, it, vi } from 'vitest';
import { listPurchases, uploadInvoice, ApiError } from './purchases';

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);
afterEach(() => fetchMock.mockReset());

const photo = new File(['jpeg'], 'nota.jpg', { type: 'image/jpeg' });

describe('listPurchases', () => {
  it('gives up on a hanging connection, but the upload (a long request) has no limit', async () => {
    fetchMock.mockResolvedValue(Response.json([]));
    await listPurchases();
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ signal: expect.any(AbortSignal) });
    await uploadInvoice(photo).catch(() => {});
    expect((fetchMock.mock.calls[1]?.[1] as RequestInit).signal).toBeUndefined();
  });
});

describe('uploadInvoice', () => {
  it('posts the photo as multipart with cookies and returns id + status', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ id: 'abc', status: 'ok' }));
    await expect(uploadInvoice(photo)).resolves.toEqual({ id: 'abc', status: 'ok' });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/invoice\/upload_invoice$/);
    expect(init).toMatchObject({ method: 'POST', credentials: 'include' });
    expect((init.body as FormData).get('image')).toBe(photo);
  });

  it('throws ApiError carrying the HTTP status', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 422 }));
    await expect(uploadInvoice(photo)).rejects.toMatchObject({
      constructor: ApiError,
      status: 422,
    });
  });

  it('422 carries the reason, so "not a grocery receipt" differs from "unreadable"', async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ detail: { reason: 'invalid' } }, { status: 422 }),
    );
    await expect(uploadInvoice(photo)).rejects.toMatchObject({ status: 422, reason: 'invalid' });
  });

  it('409 throws ApiError with the already saved purchase id', async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ detail: { purchase_id: 'p9' } }, { status: 409 }),
    );
    await expect(uploadInvoice(photo)).rejects.toMatchObject({ status: 409, purchaseId: 'p9' });
  });
});
