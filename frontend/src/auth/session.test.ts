import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const AUTH = 'http://auth.test/auth/v1';
const KEY = 'accountable-session';
const CONFIG = {
  supabase_url: 'http://auth.test',
  supabase_publishable_key: 'publishable-key',
  team_timezone: 'Europe/London',
};

type Reply = { status: number; body?: unknown } | Error;

function nowSeconds() {
  return Math.floor(Date.now() / 1000);
}

function grant(token: string, email = 'test@example.com', lifetime = 3600) {
  return {
    status: 200,
    body: {
      access_token: `access-${token}`,
      token_type: 'bearer',
      expires_in: lifetime,
      expires_at: nowSeconds() + lifetime,
      refresh_token: `refresh-${token}`,
      user: { id: 'u1', email },
    },
  };
}

function stored(token: string, secondsLeft: number, email = 'test@example.com') {
  return {
    access_token: `access-${token}`,
    refresh_token: `refresh-${token}`,
    expires_at: nowSeconds() + secondsLeft,
    email,
  };
}

/** Answers Supabase Auth and the config by URL. Each handler gives the reply for one call. */
function fakeAuth(handlers: Record<string, () => Reply | Promise<Reply>>) {
  const fetchMock = vi.fn<typeof fetch>(async (input) => {
    const url = String(input);
    if (url === '/api/config') return Response.json(CONFIG);
    const handler = handlers[url.replace(AUTH, '')];
    if (!handler) return new Response(null, { status: 404 });
    const reply = await handler();
    if (reply instanceof Error) throw reply;
    return reply.status === 204
      ? new Response(null, { status: 204 })
      : Response.json(reply.body ?? {}, { status: reply.status });
  });
  vi.stubGlobal('fetch', fetchMock);
  const authCalls = () =>
    fetchMock.mock.calls
      .filter(([url]) => String(url).startsWith(AUTH))
      .map(([url, init]) => ({
        path: String(url).replace(AUTH, ''),
        headers: (init?.headers ?? {}) as Record<string, string>,
        body: init?.body ? (JSON.parse(String(init.body)) as unknown) : undefined,
      }));
  return { authCalls };
}

/** The session module as a new page load sees it, with whatever is in storage now. */
async function loadSession() {
  vi.resetModules();
  return import('./session');
}

/** What another tab writing the session looks like from this one. */
function otherTabWrites(value: unknown) {
  if (value === null) localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, JSON.stringify(value));
  window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('signIn', () => {
  it('stores the session and sends the publishable key', async () => {
    const { authCalls } = fakeAuth({ '/token?grant_type=password': () => grant('a') });
    const session = await loadSession();

    await session.signIn('test@example.com', 'test-password');

    expect(authCalls()).toEqual([
      {
        path: '/token?grant_type=password',
        headers: expect.objectContaining({ apikey: 'publishable-key' }),
        body: { email: 'test@example.com', password: 'test-password' },
      },
    ]);
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual({
      access_token: 'access-a',
      refresh_token: 'refresh-a',
      expires_at: expect.any(Number),
      email: 'test@example.com',
    });
    await expect(session.accessToken()).resolves.toBe('access-a');
  });

  it('reports wrong credentials on a 400', async () => {
    fakeAuth({ '/token?grant_type=password': () => ({ status: 400 }) });
    const session = await loadSession();

    const error = await session.signIn('test@example.com', 'wrong').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(session.SignInError);
    expect((error as InstanceType<typeof session.SignInError>).kind).toBe('credentials');
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it.each<[string, Reply]>([
    ['a network failure', new TypeError('Failed to fetch')],
    ['a server error', { status: 500 }],
  ])('reports the service as unreachable on %s', async (_, reply) => {
    fakeAuth({ '/token?grant_type=password': () => reply });
    const session = await loadSession();

    const error = await session.signIn('test@example.com', 'test-password').catch((e) => e);

    expect((error as InstanceType<typeof session.SignInError>).kind).toBe('unreachable');
  });
});

describe('accessToken', () => {
  it('refuses when nobody is signed in', async () => {
    fakeAuth({});
    const session = await loadSession();
    await expect(session.accessToken()).rejects.toBeInstanceOf(session.NotSignedInError);
  });

  it('keeps a session across a reload', async () => {
    const { authCalls } = fakeAuth({});
    localStorage.setItem(KEY, JSON.stringify(stored('a', 3600)));
    const session = await loadSession();

    await expect(session.accessToken()).resolves.toBe('access-a');
    expect(authCalls()).toEqual([]);
  });

  it('renews a token near expiry once, however many calls are waiting', async () => {
    const { authCalls } = fakeAuth({ '/token?grant_type=refresh_token': () => grant('b') });
    localStorage.setItem(KEY, JSON.stringify(stored('a', 30)));
    const session = await loadSession();

    const tokens = await Promise.all([
      session.accessToken(),
      session.accessToken(),
      session.accessToken(),
    ]);

    expect(tokens).toEqual(['access-b', 'access-b', 'access-b']);
    expect(authCalls()).toEqual([
      {
        path: '/token?grant_type=refresh_token',
        headers: expect.objectContaining({ apikey: 'publishable-key' }),
        body: { refresh_token: 'refresh-a' },
      },
    ]);
    expect(JSON.parse(localStorage.getItem(KEY)!).refresh_token).toBe('refresh-b');
  });

  it("picks up another tab's renewal without asking again", async () => {
    const { authCalls } = fakeAuth({ '/token?grant_type=refresh_token': () => grant('c') });
    localStorage.setItem(KEY, JSON.stringify(stored('a', 30)));
    const session = await loadSession();

    otherTabWrites(stored('b', 3600));

    await expect(session.accessToken()).resolves.toBe('access-b');
    expect(authCalls()).toEqual([]);
  });

  it('checks storage after a refused renewal, since another tab may have renewed', async () => {
    fakeAuth({
      '/token?grant_type=refresh_token': () => {
        // The other tab used the refresh token first, and its write hasn't been announced yet.
        localStorage.setItem(KEY, JSON.stringify(stored('b', 3600)));
        return { status: 400 };
      },
    });
    localStorage.setItem(KEY, JSON.stringify(stored('a', 30)));
    const session = await loadSession();

    await expect(session.accessToken()).resolves.toBe('access-b');
  });

  it.each<[string, Reply]>([
    ['refused', { status: 400 }],
    ['unreachable', new TypeError('Failed to fetch')],
  ])('signs out when the renewal is %s and no other tab renewed', async (_, reply) => {
    fakeAuth({ '/token?grant_type=refresh_token': () => reply });
    localStorage.setItem(KEY, JSON.stringify(stored('a', 30)));
    const session = await loadSession();

    await expect(session.accessToken()).rejects.toBeInstanceOf(session.NotSignedInError);
    expect(localStorage.getItem(KEY)).toBeNull();
  });
});

describe('signOut', () => {
  it('ends the session here and tells Supabase', async () => {
    const { authCalls } = fakeAuth({ '/logout': () => ({ status: 204 }) });
    localStorage.setItem(KEY, JSON.stringify(stored('a', 3600)));
    const session = await loadSession();

    await session.signOut();

    expect(localStorage.getItem(KEY)).toBeNull();
    await expect(session.accessToken()).rejects.toBeInstanceOf(session.NotSignedInError);
    expect(authCalls()).toEqual([
      {
        path: '/logout',
        headers: expect.objectContaining({ Authorization: 'Bearer access-a' }),
        body: undefined,
      },
    ]);
  });

  it('still signs out when Supabase cannot be reached', async () => {
    fakeAuth({ '/logout': () => new TypeError('Failed to fetch') });
    localStorage.setItem(KEY, JSON.stringify(stored('a', 3600)));
    const session = await loadSession();

    await session.signOut();

    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('does nothing when nobody is signed in', async () => {
    const { authCalls } = fakeAuth({});
    const session = await loadSession();
    await session.signOut();
    expect(authCalls()).toEqual([]);
  });
});

describe('useSession and onSessionEnd', () => {
  it('follows sign-in and sign-out, here and in other tabs', async () => {
    fakeAuth({
      '/token?grant_type=password': () => grant('a'),
      '/logout': () => ({ status: 204 }),
    });
    const session = await loadSession();
    const ended = vi.fn();
    session.onSessionEnd(ended);
    const { result } = renderHook(() => session.useSession());
    expect(result.current).toBeNull();

    await act(() => session.signIn('test@example.com', 'test-password'));
    expect(result.current).toEqual({ email: 'test@example.com' });
    expect(ended).not.toHaveBeenCalled();

    act(() => otherTabWrites(stored('b', 3600, 'alex@example.com')));
    expect(result.current).toEqual({ email: 'alex@example.com' });
    expect(ended).toHaveBeenCalledTimes(1);

    act(() => otherTabWrites(null));
    expect(result.current).toBeNull();
    expect(ended).toHaveBeenCalledTimes(2);
  });

  it('ignores storage it cannot read and stops calling a listener that left', async () => {
    fakeAuth({});
    localStorage.setItem(KEY, 'not json');
    const session = await loadSession();
    await expect(session.accessToken()).rejects.toBeInstanceOf(session.NotSignedInError);

    const ended = vi.fn();
    const stop = session.onSessionEnd(ended);
    otherTabWrites(stored('a', 3600));
    stop();
    otherTabWrites(null);
    expect(ended).not.toHaveBeenCalled();
  });
});
