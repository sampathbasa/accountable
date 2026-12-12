import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '../test/utils';
import { TopBar } from './TopBar';

describe('TopBar', () => {
  it('has the search at the left and the menu at the right', () => {
    renderWithProviders(<TopBar />);
    const search = screen.getByRole('combobox', {
      name: /Search organizations, contacts and deals/,
    });
    const menu = screen.getByRole('button', { name: 'Your menu' });
    expect(search.compareDocumentPosition(menu) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(menu).toHaveTextContent('TE');
  });
});
