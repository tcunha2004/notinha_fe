import type { User } from '../types';
import { giveUp, request } from './api';

/** The last user the API confirmed, so a reload without signal can still open the app. */
const SAVED_USER = 'notinha:user';

// Storage can be blocked or full: then only the offline start is lost.
function saveUser(user: User | null) {
  try {
    if (user) localStorage.setItem(SAVED_USER, JSON.stringify(user));
    else localStorage.removeItem(SAVED_USER);
  } catch {
    // ignored, see above
  }
}

export function getSavedUser(): User | null {
  try {
    return JSON.parse(localStorage.getItem(SAVED_USER) ?? 'null') as User | null;
  } catch {
    return null;
  }
}

export async function getMe(): Promise<User | null> {
  const response = await request('/auth/me', { signal: giveUp() });
  if (response.status === 401) {
    saveUser(null); // expired or logged out: whoever opens the app next must not inherit this user
    return null;
  }
  if (!response.ok) throw new Error(`GET /auth/me failed: ${response.status}`);
  const user = (await response.json()) as User;
  saveUser(user);
  return user;
}

export async function loginWithGoogle(credential: string): Promise<User> {
  const response = await request('/auth/google', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential }),
  });
  if (!response.ok) throw new Error(`POST /auth/google failed: ${response.status}`);
  return response.json();
}

export async function logout(): Promise<void> {
  const response = await request('/auth/logout', { method: 'POST' });
  if (!response.ok) throw new Error(`POST /auth/logout failed: ${response.status}`);
  saveUser(null);
}
