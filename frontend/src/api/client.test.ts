import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useSession } from '../auth/session';
import { storeSession } from '../test/utils';
import { api, ApiError, NETWORK_MESSAGE } from './client';

const AUTH = 'Bearer test-token';

function answer(status: number, body?: unknown) {
  const fetchMock = vi.fn(
    async () =>
      new Response(body === undefined ? null : JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
}

beforeEach(() => {
  storeSession('test@example.com');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('sign-in', () => {
  it('refuses without calling the backend when nobody is signed in', async () => {
    const fetchMock = answer(200, []);
    storeSession(null);
    const error = await failure(api.get('/deals'));
    expect(error.status).toBe(401);
    expect(error.message).toBe('Sign in to continue');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('signs out on a 401, which shows the sign-in screen', async () => {
    answer(401, { detail: 'Sign in to continue' });
    const { result } = renderHook(() => useSession());
    expect(result.current).toEqual({ email: 'test@example.com' });

    const error = await act(() => failure(api.get('/deals')));

    expect(error.status).toBe(401);
    expect(error.message).toBe('Sign in to continue');
    expect(result.current).toBeNull();
    expect(localStorage.getItem('accountable-session')).toBeNull();
  });

  it("shows the backend's message on a 503", async () => {
    const detail = "Can't check your sign-in right now. Try again in a minute.";
    answer(503, { detail });
    const error = await failure(api.get('/deals'));
    expect(error.status).toBe(503);
    expect(error.message).toBe(detail);
  });
});

describe('api', () => {
  it('gets JSON from under /api without a body', async () => {
    const fetchMock = answer(200, [{ id: 1 }]);
    await expect(api.get('/deals')).resolves.toEqual([{ id: 1 }]);
    expect(fetchMock).toHaveBeenCalledWith('/api/deals', {
      method: 'GET',
      headers: { Authorization: AUTH },
      body: undefined,
    });
  });

  it('sends a body as JSON on post and patch', async () => {
    const fetchMock = answer(200, { id: 2 });
    await api.post('/contacts', { name: 'Ada' });
    await api.patch('/contacts/2', { status: 'customer' });
    expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/contacts', {
      method: 'POST',
      headers: { Authorization: AUTH, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Ada' }),
    });
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/contacts/2', {
      method: 'PATCH',
      headers: { Authorization: AUTH, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'customer' }),
    });
  });

  it('resolves a 204 delete with nothing', async () => {
    const fetchMock = answer(204);
    await expect(api.delete('/deals/3')).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/deals/3',
      expect.objectContaining({ method: 'DELETE' }),
    );
  });

  it("says the app can't be reached when fetch itself fails", async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );
    const error = await failure(api.get('/deals'));
    expect(error.status).toBe(0);
    expect(error.message).toBe(NETWORK_MESSAGE);
  });

  it.each([502, 504])("says the app can't be reached on a %i from the proxy", async (status) => {
    answer(status, { message: 'Bad gateway' });
    const error = await failure(api.get('/deals'));
    expect(error.status).toBe(status);
    expect(error.message).toBe(NETWORK_MESSAGE);
  });

  it('says to check the connection when it cannot reach the app', () => {
    expect(NETWORK_MESSAGE).toBe(
      "Can't reach Accountable. Check your internet connection and try again.",
    );
  });

  it("says the app can't be reached when an error has no JSON body", async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('Internal Server Error', { status: 500 })),
    );
    const error = await failure(api.get('/deals'));
    expect(error.status).toBe(500);
    expect(error.message).toBe(NETWORK_MESSAGE);
  });

  it("uses the reply's message and keeps its field errors and body", async () => {
    const body = { message: 'Check the highlighted fields', errors: { name: 'Enter a name' } };
    answer(422, body);
    const error = await failure(api.post('/deals', {}));
    expect(error.status).toBe(422);
    expect(error.message).toBe('Check the highlighted fields');
    expect(error.errors).toEqual({ name: 'Enter a name' });
    expect(error.body).toEqual(body);
  });

  it('falls back to the first field error when there is no message', async () => {
    answer(422, { errors: { email: 'Enter a valid email', name: 'Enter a name' } });
    const error = await failure(api.post('/contacts', {}));
    expect(error.message).toBe('Enter a valid email');
  });

  it('falls back to a generic message when the reply says nothing useful', async () => {
    answer(400, {});
    const error = await failure(api.get('/deals'));
    expect(error.message).toBe('Something went wrong. Try again.');
    expect(error.errors).toEqual({});
  });
});
