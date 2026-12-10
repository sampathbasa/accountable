import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Money } from './Money';

describe('Money', () => {
  it('shows whole dollars in full', () => {
    render(<Money cents={1250000} />);
    expect(screen.getByText('US$12,500')).toBeInTheDocument();
  });

  it('shows a short amount when asked', () => {
    render(<Money cents={1250000} short />);
    expect(screen.getByText('US$12.5k')).toBeInTheDocument();
  });
});
