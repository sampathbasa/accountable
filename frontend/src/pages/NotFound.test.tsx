import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '../test/utils';
import { NotFound } from './NotFound';

describe('NotFound', () => {
  it('says there is no page and links to the dashboard', () => {
    renderWithProviders(<NotFound />);
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
    expect(screen.getByText("There's no page at this address.")).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to the dashboard' })).toHaveAttribute('href', '/');
  });

  it.each([
    ['deal', '/deals', 'Deals'],
    ['contact', '/contacts', 'Contacts'],
    ['organization', '/organizations', 'Organizations'],
  ] as const)('says the %s is gone and links to its list', (kind, to, name) => {
    renderWithProviders(<NotFound kind={kind} />);
    expect(screen.getByRole('heading', { name: `No such ${kind}` })).toBeInTheDocument();
    expect(
      screen.getByText(`This ${kind} doesn't exist. It may have been deleted.`),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: `Go to ${name}` })).toHaveAttribute('href', to);
  });
});
