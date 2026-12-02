import type { ItemInput, Product, Purchase } from '../types';
import { API_BASE, giveUp, NetworkError, request } from './api';

/** The API answered with an error. `status` tells the screens what to show (401 = logged out). */
export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`API error ${status}`);
  }
}

async function json<T>(response: Response): Promise<T> {
  if (!response.ok) throw new ApiError(response.status);
  return response.json() as Promise<T>;
}

/** Newest first. */
export async function listPurchases(): Promise<Purchase[]> {
  return json(await request('/purchases', { signal: giveUp() }));
}

/** undefined when it doesn't exist or belongs to someone else. */
export async function getPurchase(id: string): Promise<Purchase | undefined> {
  const response = await request(`/purchases/${encodeURIComponent(id)}`);
  // 422 = not even a valid id
  if (response.status === 404 || response.status === 422) return undefined;
  return json(response);
}

/** The whole product catalog (shared by every user), sorted by name. */
export async function listProducts(): Promise<Product[]> {
  return json(await request('/products'));
}

/** Edits an item (or adds one when `itemId` is undefined); resolves to the re-checked purchase. */
export async function saveItem(
  purchaseId: string,
  itemId: string | undefined,
  item: ItemInput,
): Promise<Purchase> {
  const path = `/purchases/${purchaseId}/items${itemId ? `/${itemId}` : ''}`;
  const response = await request(path, {
    method: itemId ? 'PATCH' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(item),
  });
  return json(response);
}

/** Corrects the receipt total (e.g. cut off in the photo); resolves to the re-checked purchase. */
export async function saveTotal(purchaseId: string, totalAmount: number): Promise<Purchase> {
  const response = await request(`/purchases/${purchaseId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ total_amount: totalAmount }),
  });
  return json(response);
}

/** Removes an item (e.g. read twice); resolves to the re-checked purchase. */
export async function deleteItem(purchaseId: string, itemId: string): Promise<Purchase> {
  return json(await request(`/purchases/${purchaseId}/items/${itemId}`, { method: 'DELETE' }));
}

/** Deletes the purchase, its items and the receipt photo. */
export async function deletePurchase(purchaseId: string): Promise<void> {
  const response = await request(`/purchases/${purchaseId}`, { method: 'DELETE' });
  if (!response.ok) throw new ApiError(response.status);
}

/** Opens the receipt photo; the API redirects to a short-lived S3 link. */
export const photoUrl = (purchaseId: string) => `${API_BASE}/purchases/${purchaseId}/photo`;

/** The pipeline of an upload job, as the API reports it. */
export interface UploadJob {
  status: 'processing' | 'done' | 'failed' | 'cancelled';
  /** The pipeline node running now: extract, lookup, interpret, store_logo, save, smart_list_check. */
  step: string;
  purchase_id?: string;
  reason?: string;
}

/** Why a job did not end in a saved purchase. The first five come from the API (`duplicate` carries
 *  the existing purchase); `lost` = the API no longer knows the job (restart, expired) and
 *  `timeout` = it took longer than we wait. */
const FAILURES = [
  'unreadable',
  'invalid',
  'duplicate',
  'unavailable',
  'unexpected',
  'lost',
  'timeout',
] as const;
export type UploadFailure = (typeof FAILURES)[number];

export class UploadError extends Error {
  constructor(
    readonly reason: UploadFailure,
    readonly purchaseId?: string,
  ) {
    super(`Upload failed: ${reason}`);
  }
}

/** Sends the receipt photo; the API answers at once with the job that reads it (a proxy would cut a
 *  request that waited for the AI). Errors are `ApiError` (401 = logged out, 413 = photo too big for the
 *  host's limit). No time limit: the body is a big upload. `replacePurchaseId` ("Ler a nota de novo"): the
 *  API swaps that purchase for the new one, only if the read succeeds. */
export async function startUpload(
  file: File,
  signal?: AbortSignal,
  replacePurchaseId?: string,
): Promise<string> {
  const body = new FormData();
  body.append('image', file);
  if (replacePurchaseId) body.append('replace_purchase_id', replacePurchaseId);
  const response = await request('/invoice/upload_invoice', { method: 'POST', body, signal });
  return (await json<{ job_id: string }>(response)).job_id;
}

/** undefined when the API doesn't know the job: unknown, expired or someone else's. */
export async function getUploadJob(jobId: string): Promise<UploadJob | undefined> {
  const response = await request(`/invoice/jobs/${encodeURIComponent(jobId)}`, {
    signal: giveUp(),
  });
  if (response.status === 404) return undefined;
  return json(response);
}

/** Cancelar: the API stops the job before its next step and the purchase is not saved. If it had
 *  already finished, the state is still `done` (the purchase stands): the caller must look at it.
 *  undefined when the API doesn't know the job. */
export async function cancelUpload(jobId: string): Promise<UploadJob | undefined> {
  const response = await request(`/invoice/jobs/${encodeURIComponent(jobId)}/cancel`, {
    method: 'POST',
    signal: giveUp(),
  });
  if (response.status === 404) return undefined;
  return json(response);
}

/** Polls a job this often, and gives up after the maximum (the API's own limits add up to a few minutes). */
const POLL_MS = 1500;
const MAX_WAIT_MS = 5 * 60_000;
/** Polls that fail in a row (no network, API 5xx) before the failure is shown. */
const MAX_POLL_FAILURES = 3;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Sends the photo and follows its job until the purchase is saved: resolves to the purchase id,
 *  reports the job and each real step on the way. Rejects with `UploadError` (the job failed, was lost
 *  or took too long), `ApiError` or `NetworkError`. Aborting `signal` stops it (it rejects).
 *  It does not cancel the job: see `cancelUpload`. */
export async function watchUpload(
  file: File,
  opts: {
    signal: AbortSignal;
    onJob: (jobId: string) => void;
    onStep: (step: string) => void;
    /** The purchase this read replaces. */
    replacePurchaseId?: string;
    pollMs?: number;
    maxWaitMs?: number;
  },
): Promise<string> {
  const { signal, pollMs = POLL_MS, maxWaitMs = MAX_WAIT_MS } = opts;
  const jobId = await startUpload(file, signal, opts.replacePurchaseId);
  opts.onJob(jobId);
  const deadline = Date.now() + maxWaitMs;
  let failures = 0;
  for (;;) {
    signal.throwIfAborted();
    if (Date.now() > deadline) throw new UploadError('timeout');
    let job: UploadJob | undefined;
    try {
      job = await getUploadJob(jobId);
      failures = 0;
    } catch (error) {
      signal.throwIfAborted();
      const transient =
        error instanceof NetworkError || (error instanceof ApiError && error.status >= 500);
      if (!transient || ++failures >= MAX_POLL_FAILURES) throw error;
      await sleep(pollMs);
      continue;
    }
    signal.throwIfAborted();
    if (!job) throw new UploadError('lost');
    opts.onStep(job.step);
    if (job.status === 'done' && job.purchase_id) return job.purchase_id;
    if (job.status === 'failed') {
      const known = (FAILURES as readonly string[]).includes(job.reason ?? '');
      throw new UploadError(known ? (job.reason as UploadFailure) : 'unexpected', job.purchase_id);
    }
    // Cancelled by someone else (another tab): nothing to wait for.
    if (job.status === 'cancelled') throw new UploadError('lost');
    await sleep(pollMs);
  }
}
