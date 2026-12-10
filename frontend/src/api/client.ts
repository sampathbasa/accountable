// Fetch wrapper. Every failure becomes an ApiError with status, message and field errors.

export const NETWORK_MESSAGE = "Can't reach Accountable. Check it's still running in the terminal.";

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

export async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, NETWORK_MESSAGE);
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
    if (
      response.status === 502 ||
      response.status === 503 ||
      response.status === 504 ||
      data === null
    ) {
      throw new ApiError(response.status, NETWORK_MESSAGE);
    }
    const record = data as { message?: string; errors?: Record<string, string> };
    const errors = record.errors ?? {};
    const message =
      record.message ?? Object.values(errors)[0] ?? 'Something went wrong. Try again.';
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
