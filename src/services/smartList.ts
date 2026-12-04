import type { SmartList } from '../types';
import { request } from './api';
import { ApiError } from './purchases';

/** The last list the API sent, to use inside the market without signal. */
const COPY = 'notinha:smart-list';
/** Checks (item id → checked) the API hasn't received yet. */
const PENDING = 'notinha:smart-list-pending';

type Pending = Record<string, boolean>;

// Storage can be blocked or full: then only the offline use is lost.
function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignored, see above
  }
}

const pending = () => read<Pending>(PENDING) ?? {};

/** Removes what was sent, unless a newer tap replaced it meanwhile. */
function settle(id: string, checked: boolean) {
  const queue = pending();
  if (queue[id] !== checked) return;
  write(PENDING, Object.fromEntries(Object.entries(queue).filter(([other]) => other !== id)));
}

function withPending(list: SmartList): SmartList {
  const queue = pending();
  return { ...list, items: list.items.map((i) => ({ ...i, checked: queue[i.id] ?? i.checked })) };
}

/** A weak signal doesn't fail, it hangs: past this, treat it as no network. */
const TIMEOUT_MS = 8000;

/** The response, or the network error. */
const attempt = (path: string, init?: RequestInit) =>
  request(path, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) }).catch(
    (error: Error) => error,
  );

/** No network, or the API is down: worth trying again later. */
const unreachable = (response: Response | Error): response is Error =>
  response instanceof Error || response.status >= 500;

const sendCheck = (id: string, checked: boolean) =>
  attempt(`/smart_list/items/${encodeURIComponent(id)}/check`, {
    method: checked ? 'POST' : 'DELETE',
  });

/** false = the API couldn't be reached. */
async function sendPending() {
  for (const [id, checked] of Object.entries(pending())) {
    const response = await sendCheck(id, checked);
    // Can't reach it, or logged out: keep this one and the rest.
    if (unreachable(response)) return false;
    if (response.status === 401) break;
    settle(id, checked); // sent, or the item is gone (404): nothing left to resend
  }
  return true;
}

function savedCopy(): SmartList | null {
  const copy = read<SmartList>(COPY);
  return copy && { ...withPending(copy), offline: true };
}

/** Sends what's pending, then reads the list. Without network: the saved copy, `offline: true`. */
export async function getSmartList(): Promise<SmartList> {
  // Already unreachable: don't wait for a second time limit when there's a copy to show.
  if (!(await sendPending())) {
    const copy = savedCopy();
    if (copy) return copy;
  }
  const response = await attempt('/smart_list');
  if (response instanceof Response && response.ok) {
    try {
      const list = (await response.json()) as SmartList;
      write(COPY, list);
      return withPending(list);
    } catch (error) {
      // Cut off midway (weak signal, time limit).
      const copy = savedCopy();
      if (copy) return copy;
      throw error;
    }
  }
  const copy = unreachable(response) ? savedCopy() : null;
  if (copy) return copy;
  throw response instanceof Error ? response : new ApiError(response.status);
}

/** Without network it resolves anyway: the check stays pending and goes with the next load. */
export async function setItemChecked(id: string, checked: boolean): Promise<void> {
  // Queued before sending: the tap is never lost, and an older one can't be replayed over it.
  write(PENDING, { ...pending(), [id]: checked });
  const copy = read<SmartList>(COPY);
  if (copy) {
    write(COPY, { ...copy, items: copy.items.map((i) => (i.id === id ? { ...i, checked } : i)) });
  }
  const response = await sendCheck(id, checked);
  if (unreachable(response)) return;
  if (response.status === 401) throw new ApiError(401); // stays pending until the next login
  settle(id, checked);
  // 404: the item already left the list (new daily run, or a receipt); the reload shows that.
  if (!response.ok && response.status !== 404) throw new ApiError(response.status);
}

/** "Não tenho a nota". */
export async function dismissWarning(): Promise<void> {
  const response = await request('/smart_list/warning/dismiss', { method: 'POST' });
  if (!response.ok) throw new ApiError(response.status);
}

function remove(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignored, see above
  }
}

/** No session (expired, or never logged in): whoever logs in next must not see this copy.
 *  The queued checks stay: they're sent after logging in again (another account gets a 404). */
export const forgetSmartListCopy = () => remove(COPY);

/** On logout: another account on this device must never see this list. */
export function clearSmartList() {
  remove(COPY);
  remove(PENDING);
}
