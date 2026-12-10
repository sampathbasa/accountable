import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { DateText } from './DateText';

describe('DateText', () => {
  it('shows the date', () => {
    render(<DateText date="2026-12-09" />);
    expect(screen.getByText('9 Dec 2026')).toBeInTheDocument();
    expect(screen.queryByText('Late')).not.toBeInTheDocument();
  });

  it('puts the prefix before the date', () => {
    render(<DateText date="2026-12-09" prefix="Closes " />);
    expect(screen.getByText('Closes 9 Dec 2026')).toBeInTheDocument();
  });

  it('flags a late date', () => {
    render(<DateText date="2026-11-30" late />);
    expect(screen.getByText('30 Nov 2026')).toBeInTheDocument();
    expect(screen.getByText('Late')).toBeInTheDocument();
  });

  it('shows the fallback text when there is no date', () => {
    render(<DateText date={null} empty="No close date" />);
    expect(screen.getByText('No close date')).toBeInTheDocument();
  });

  it('shows nothing for no date and no fallback', () => {
    const { container } = render(<DateText date={null} />);
    expect(container).toHaveTextContent(/^$/);
  });
});
