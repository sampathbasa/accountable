import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation, useNavigationType } from 'react-router';
import { vi } from 'vitest';

import type { ContactRow, DealRow, OrganizationRow } from '../api/types';
import { SESSION_KEY } from '../auth/session';
import { Toaster } from '../components/Toaster';
import { setTeamZone } from '../lib/dates';

// The team's zone in every test, whatever zone the machine is in.
setTeamZone('Europe/London');

/**
 * Puts a session in storage and tells the session module, as another tab's sign-in would.
 * `null` signs out.
 */
export function storeSession(email: string | null) {
  if (email === null) localStorage.removeItem(SESSION_KEY);
  else {
    // Far in the future, so fake clocks in tests never make it look expired.
    const session = {
      access_token: 'test-token',
      refresh_token: 'test-refresh',
      expires_at: 4_000_000_000,
      email,
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }
  // In act, so whatever is on screen shows the change before the test looks.
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key: SESSION_KEY }));
  });
}

/** Signs in as the default test person, unless someone is signed in already. */
function ensureSignedIn() {
  if (localStorage.getItem(SESSION_KEY) === null) storeSession('test@example.com');
}

export function makeTestClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity }, mutations: { retry: false } },
  });
}

/** Shows where the router is, and whether the last change replaced the history entry. */
export function LocationProbe() {
  const location = useLocation();
  const type = useNavigationType();
  return (
    <div data-testid="location" data-type={type}>
      {location.pathname}
      {location.search}
    </div>
  );
}

interface Options {
  route?: string;
  path?: string;
  client?: QueryClient;
  /** Who is signed in. Defaults to test@example.com. `null` renders signed out. */
  email?: string | null;
}

export function renderWithProviders(
  ui: ReactNode,
  { route = '/', path = '*', client = makeTestClient(), email = 'test@example.com' }: Options = {},
) {
  storeSession(email);
  const result = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>
        <Toaster>
          <Routes>
            <Route
              path={path}
              element={
                <>
                  {ui}
                  <LocationProbe />
                </>
              }
            />
            <Route path="*" element={<LocationProbe />} />
          </Routes>
        </Toaster>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...result, client };
}

type Handler = (
  body: unknown,
) => { status?: number; body?: unknown } | Promise<{ status?: number; body?: unknown }>;

/**
 * Replaces fetch with handlers keyed "METHOD /api/path". Returns the calls made, in order.
 * Unknown requests answer 404 so a test notices them. Signs in as the test person first, unless
 * someone is signed in already, since every call carries the token.
 */
export function mockApi(handlers: Record<string, Handler | unknown>) {
  ensureSignedIn();
  const calls: { method: string; path: string; body: unknown }[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const method = (init?.method ?? 'GET').toUpperCase();
    const path = String(input);
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, path, body });
    const handler = handlers[`${method} ${path}`];
    if (handler === undefined) {
      return new Response(JSON.stringify({ message: `No handler for ${method} ${path}` }), {
        status: 404,
      });
    }
    const result =
      typeof handler === 'function' ? await (handler as Handler)(body) : { body: handler };
    const status = result.status ?? 200;
    return new Response(status === 204 ? null : JSON.stringify(result.body ?? null), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  });
  vi.stubGlobal('fetch', fetchMock);
  return calls;
}

const STAMP = '2026-01-01T09:00:00';

export function org(
  id: number,
  name: string,
  extra: Partial<OrganizationRow> = {},
): OrganizationRow {
  return {
    id,
    name,
    website: null,
    industry: null,
    notes: null,
    created_at: STAMP,
    updated_at: STAMP,
    created_by: null,
    updated_by: null,
    contact_count: 0,
    open_deal_count: 0,
    open_value_cents: 0,
    ...extra,
  };
}

export function contact(id: number, name: string, extra: Partial<ContactRow> = {}): ContactRow {
  return {
    id,
    name,
    email: null,
    phone: null,
    job_title: null,
    organization_id: null,
    organization_name: null,
    status: 'lead',
    created_at: STAMP,
    updated_at: STAMP,
    created_by: null,
    updated_by: null,
    ...extra,
  };
}

export function deal(id: number, name: string, extra: Partial<DealRow> = {}): DealRow {
  return {
    id,
    name,
    organization_id: 1,
    organization_name: 'Org',
    main_contact_id: null,
    main_contact_name: null,
    stage: 'new',
    value_cents: 100000,
    probability: 10,
    close_date: null,
    position: 0,
    created_at: STAMP,
    updated_at: STAMP,
    created_by: null,
    updated_by: null,
    expected_cents: 10000,
    late: false,
    ...extra,
  };
}
