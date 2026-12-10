import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation, useNavigationType } from 'react-router';
import { vi } from 'vitest';

import type { ContactRow, DealRow, OrganizationRow } from '../api/types';
import { Toaster } from '../components/Toaster';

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
}

export function renderWithProviders(
  ui: ReactNode,
  { route = '/', path = '*', client = makeTestClient() }: Options = {},
) {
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
 * Unknown requests answer 404 so a test notices them.
 */
export function mockApi(handlers: Record<string, Handler | unknown>) {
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
    expected_cents: 10000,
    late: false,
    ...extra,
  };
}
