import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';

import { App, AppRoutes } from './App';
import type { Dashboard, Pipeline } from './api/types';
import { Toaster } from './components/Toaster';
import { makeTestClient, mockApi, storeSession } from './test/utils';

const DASHBOARD: Dashboard = {
  today: '2026-12-09',
  open: { value_cents: 0, expected_cents: 0, count: 0 },
  won_month: { value_cents: 0, count: 0 },
  follow_ups_due: { overdue: 0, upcoming: 0 },
  ribbon: [],
  months: [],
  funnel: [],
  follow_ups: [],
  recent: [],
};

const PIPELINE: Pipeline = {
  open_value_cents: 0,
  open_expected_cents: 0,
  open_count: 0,
  columns: [],
};

const API = {
  'GET /api/dashboard': DASHBOARD,
  'GET /api/pipeline': PIPELINE,
  'GET /api/deals': [],
  'GET /api/contacts': [],
  'GET /api/organizations': [],
};

function renderRoutesAt(route: string) {
  render(
    <QueryClientProvider client={makeTestClient()}>
      <MemoryRouter initialEntries={[route]}>
        <Toaster>
          <AppRoutes />
        </Toaster>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('AppRoutes', () => {
  it.each([
    ['/', 'Dashboard'],
    ['/pipeline', 'Pipeline'],
    ['/deals', 'Deals'],
    ['/contacts', 'Contacts'],
    ['/organizations', 'Organizations'],
    ['/somewhere-else', 'Page not found'],
  ])('shows %s as the %s page inside the layout', async (route, title) => {
    mockApi(API);
    renderRoutesAt(route);
    const main = within(screen.getByRole('main'));
    expect(await main.findByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Sections' })).toBeInTheDocument();
  });

  it.each([
    ['/deals/41', 'No such deal'],
    ['/contacts/41', 'No such contact'],
    ['/organizations/41', 'No such organization'],
  ])('opens the record page at %s', async (route, title) => {
    // No handler, so the record answers 404.
    mockApi(API);
    renderRoutesAt(route);
    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
  });
});

describe('App', () => {
  it('shows the sign-in screen when signed out, at the address asked for', () => {
    window.history.pushState({}, '', '/deals');
    storeSession(null);
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Sections' })).not.toBeInTheDocument();
    expect(window.location.pathname).toBe('/deals');
  });
  it('starts on the dashboard and moves between sections', async () => {
    window.history.pushState({}, '', '/');
    const calls = mockApi(API);
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByText('Wednesday 9 December 2026')).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Organizations' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Organizations' }),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe('/organizations');
    expect(calls.map((c) => c.path)).toContain('/api/organizations');
  });
});
