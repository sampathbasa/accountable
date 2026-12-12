// Fetch wrapper. Every failure becomes an ApiError with status, message and field errors.

import { accessToken, NotSignedInError, signOut } from '../auth/session';

export const NETWORK_MESSAGE =
  "Can't reach Accountable. Check your internet connection and try again.";
const SIGN_IN_MESSAGE = 'Sign in to continue';

export class ApiError extends Error {
  status: number;
  errors: Record<string, string>;
  body: unknown;

  constructor(
    status: number,
    message: string,
    errors: Record<string, string> = {},
    body: unknown = null,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
    this.body = body;
  }
}

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

async function authorizedHeaders(hasBody: boolean): Promise<Record<string, string>> {
  let token: string;
  try {
    token = await accessToken();
  } catch (error) {
    if (error instanceof NotSignedInError) throw new ApiError(401, SIGN_IN_MESSAGE);
    throw error;
  }
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  if (hasBody) headers['Content-Type'] = 'application/json';
  return headers;
}

export async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const headers = await authorizedHeaders(body !== undefined);
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, NETWORK_MESSAGE);
  }
  if (response.status === 401) {
    void signOut(); // Shows the sign-in screen.
    throw new ApiError(401, SIGN_IN_MESSAGE);
  }
  if (response.status === 204) return undefined as T;

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (!response.ok) {
    // The Vite proxy answers 502 or 504 when the backend isn't running.
    if (response.status === 502 || response.status === 504 || data === null) {
      throw new ApiError(response.status, NETWORK_MESSAGE);
    }
    const record = data as { message?: string; detail?: unknown; errors?: Record<string, string> };
    // The backend's own 503 says it can't check the sign-in, in `detail`.
    const detail = typeof record.detail === 'string' ? record.detail : undefined;
    const errors = record.errors ?? {};
    const message =
      record.message ?? detail ?? Object.values(errors)[0] ?? 'Something went wrong. Try again.';
    throw new ApiError(response.status, message, errors, data);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body: unknown) => request<T>('POST', path, body),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  delete: (path: string) => request<void>('DELETE', path),
};
