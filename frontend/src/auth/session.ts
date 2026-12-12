// The signed-in session (docs/specs/accounts.md section 2.13). Supabase Auth gives the browser
// an access token and a refresh token. They live in localStorage so a reload, a new tab or a
// restart stays signed in, and every tab reads the same copy.
import { useMemo, useSyncExternalStore } from 'react';

import { loadConfig, type AppConfig } from '../api/config';

export const SESSION_KEY = 'accountable-session';

/** A token is renewed once it has less than this many seconds left. */
const RENEW_WITHIN_SECONDS = 60;

interface StoredSession {
  access_token: string;
  refresh_token: string;
  /** Seconds since 1970, as Supabase sends it. */
  expires_at: number;
  email: string;
}

export class NotSignedInError extends Error {
  constructor() {
    super('Sign in to continue');
    this.name = 'NotSignedInError';
  }
}

/** `credentials`: Supabase refused the email and password. `unreachable`: no usable answer. */
export class SignInError extends Error {
  kind: 'credentials' | 'unreachable';

  constructor(kind: 'credentials' | 'unreachable') {
    super(kind);
    this.name = 'SignInError';
    this.kind = kind;
  }
}

function isStoredSession(value: unknown): value is StoredSession {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.access_token === 'string' &&
    typeof v.refresh_token === 'string' &&
    typeof v.expires_at === 'number' &&
    typeof v.email === 'string'
  );
}

function readStorage(): StoredSession | null {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null');
    return isStoredSession(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function writeStorage(session: StoredSession | null) {
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // Storage is blocked or full. The session still works until the page closes.
  }
}

let current: StoredSession | null = readStorage();
const changeListeners = new Set<() => void>();
const endListeners = new Set<() => void>();

/** Takes a session as the current one. Storage is already up to date, or `persist` updates it. */
function adopt(next: StoredSession | null, persist: boolean) {
  const before = current;
  current = next;
  if (persist) writeStorage(next);
  if (before && before.email !== next?.email) endListeners.forEach((listener) => listener());
  changeListeners.forEach((listener) => listener());
}

// Another tab signed in, renewed or signed out.
window.addEventListener('storage', (event) => {
  if (event.key === SESSION_KEY || event.key === null) adopt(readStorage(), false);
});

function nowSeconds(): number {
  return Date.now() / 1000;
}

function hasTimeLeft(session: StoredSession): boolean {
  return session.expires_at - nowSeconds() >= RENEW_WITHIN_SECONDS;
}

interface TokenReply {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  user: { email: string };
}

async function requestToken(
  config: AppConfig,
  grant: 'password' | 'refresh_token',
  body: Record<string, string>,
): Promise<Response> {
  return fetch(`${config.supabase_url}/auth/v1/token?grant_type=${grant}`, {
    method: 'POST',
    headers: { apikey: config.supabase_publishable_key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function toStored(reply: TokenReply): StoredSession {
  return {
    access_token: reply.access_token,
    refresh_token: reply.refresh_token,
    expires_at: reply.expires_at,
    email: reply.user.email,
  };
}

export async function signIn(email: string, password: string): Promise<void> {
  let response: Response;
  try {
    const config = await loadConfig();
    response = await requestToken(config, 'password', { email, password });
  } catch {
    throw new SignInError('unreachable');
  }
  if (response.status === 400) throw new SignInError('credentials');
  if (!response.ok) throw new SignInError('unreachable');
  let session: StoredSession;
  try {
    session = toStored((await response.json()) as TokenReply);
  } catch {
    throw new SignInError('unreachable');
  }
  adopt(session, true);
}

/**
 * Ends the session here at once, then tells Supabase to end it too. The sign-in screen shows
 * without waiting for that call, and a failed call changes nothing for the person.
 */
export async function signOut(): Promise<void> {
  const ending = current;
  if (!ending) return;
  adopt(null, true);
  try {
    const config = await loadConfig();
    await fetch(`${config.supabase_url}/auth/v1/logout`, {
      method: 'POST',
      headers: {
        apikey: config.supabase_publishable_key,
        Authorization: `Bearer ${ending.access_token}`,
      },
    });
  } catch {
    // The tokens are gone from this browser either way.
  }
}

async function refresh(session: StoredSession): Promise<StoredSession | null> {
  try {
    const config = await loadConfig();
    const response = await requestToken(config, 'refresh_token', {
      refresh_token: session.refresh_token,
    });
    return response.ok ? toStored((await response.json()) as TokenReply) : null;
  } catch {
    return null;
  }
}

async function renew() {
  const session = current;
  if (!session) return;
  // Another tab may have renewed already. Its tokens are the only valid ones now.
  const stored = readStorage();
  if (stored && hasTimeLeft(stored)) return adopt(stored, false);

  const renewed = await refresh(session);
  if (renewed) return adopt(renewed, true);

  // Refresh tokens are used once, so a refusal can mean another tab got there first.
  const latest = readStorage();
  if (latest && latest.refresh_token !== session.refresh_token) return adopt(latest, false);
  adopt(null, true);
}

let renewing: Promise<void> | null = null;

/** One renewal at a time, shared by every caller that is waiting. */
function renewOnce(): Promise<void> {
  renewing ??= renew().finally(() => {
    renewing = null;
  });
  return renewing;
}

/** A token with at least a minute left, renewing it first when needed. */
export async function accessToken(): Promise<string> {
  if (current && !hasTimeLeft(current)) await renewOnce();
  if (!current) throw new NotSignedInError();
  return current.access_token;
}

function subscribe(listener: () => void) {
  changeListeners.add(listener);
  return () => {
    changeListeners.delete(listener);
  };
}

/** Who is signed in, or null. Re-renders when someone signs in or out. */
export function useSession(): { email: string } | null {
  const email = useSyncExternalStore(subscribe, () => current?.email ?? null);
  return useMemo(() => (email === null ? null : { email }), [email]);
}

/** Runs when the session ends, or when a different person signs in. Returns a way to stop. */
export function onSessionEnd(listener: () => void): () => void {
  endListeners.add(listener);
  return () => {
    endListeners.delete(listener);
  };
}
