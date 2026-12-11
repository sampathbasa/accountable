import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';

import { Layout } from './Layout';

function renderAt(route: string) {
  render(
    <MemoryRouter initialEntries={[route]}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="*" element={<p>Page for {route}</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

const nav = () => within(screen.getByRole('navigation', { name: 'Sections' }));

describe('Layout', () => {
  it('shows the page in the main area beside the sidebar', () => {
    renderAt('/deals');
    expect(within(screen.getByRole('main')).getByText('Page for /deals')).toBeInTheDocument();
    expect(screen.getByText('Accountable')).toBeInTheDocument();
    expect(screen.getByText('Every customer, every deal.')).toBeInTheDocument();
  });

  it('links to every section', () => {
    renderAt('/');
    const links = nav()
      .getAllByRole('link')
      .map((link) => [link.textContent, link.getAttribute('href')]);
    expect(links).toEqual([
      ['Dashboard', '/'],
      ['Pipeline', '/pipeline'],
      ['Deals', '/deals'],
      ['Contacts', '/contacts'],
      ['Organizations', '/organizations'],
    ]);
  });

  it('marks the current section', () => {
    renderAt('/deals/4');
    expect(nav().getByRole('link', { name: 'Deals' })).toHaveAttribute('aria-current', 'page');
    // The dashboard lives at "/", which every address starts with; it must not light up too.
    expect(nav().getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current');
  });

  it('marks the dashboard on its own address', () => {
    renderAt('/');
    expect(nav().getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
  });

  it('has the mode toggle in the sidebar', () => {
    renderAt('/');
    expect(
      within(screen.getByRole('complementary')).getByRole('button', { name: 'Dark mode' }),
    ).toBeInTheDocument();
  });
});
