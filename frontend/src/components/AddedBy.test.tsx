import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AddedBy } from './AddedBy';

const STAMPS = { created_at: '2026-11-02T09:15:00', updated_at: '2026-12-08T16:40:00' };

describe('AddedBy', () => {
  it('shows who added and last changed the record, with the dates', () => {
    render(
      <AddedBy
        record={{ ...STAMPS, created_by: 'test@example.com', updated_by: 'alex@example.com' }}
      />,
    );
    expect(screen.getByText('Added by test@example.com, 2 Nov 2026')).toBeInTheDocument();
    expect(screen.getByText('Last changed by alex@example.com, 8 Dec 2026')).toBeInTheDocument();
  });

  it('shows "Sample data" for records nobody signed in to add', () => {
    render(<AddedBy record={{ ...STAMPS, created_by: null, updated_by: null }} />);
    expect(screen.getByText('Added by Sample data, 2 Nov 2026')).toBeInTheDocument();
    expect(screen.getByText('Last changed by Sample data, 8 Dec 2026')).toBeInTheDocument();
  });

  it('shows only who added it in brief', () => {
    render(<AddedBy record={{ created_by: 'test@example.com', updated_by: null }} brief />);
    expect(screen.getByText('Added by test@example.com')).toBeInTheDocument();
    expect(screen.queryByText(/Last changed by/)).not.toBeInTheDocument();
  });
});
