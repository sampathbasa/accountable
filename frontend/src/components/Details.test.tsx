import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Details, RecordLayout } from './Details';

describe('Details', () => {
  it('pairs each label with its value', () => {
    render(
      <Details
        items={[
          { label: 'Email', value: 'ada@example.com' },
          { label: 'Value', value: <strong>US$12,500</strong> },
          { label: 'Probability', value: 0 },
        ]}
      />,
    );
    const terms = screen.getAllByRole('term').map((t) => t.textContent);
    const definitions = screen.getAllByRole('definition').map((d) => d.textContent);
    expect(terms).toEqual(['Email', 'Value', 'Probability']);
    expect(definitions).toEqual(['ada@example.com', 'US$12,500', '0']);
  });

  it('says "Not set" for a missing or empty value', () => {
    render(
      <Details
        items={[
          { label: 'Phone', value: null },
          { label: 'Website', value: undefined },
          { label: 'Industry', value: '' },
        ]}
      />,
    );
    expect(screen.getAllByRole('definition').map((d) => d.textContent)).toEqual([
      'Not set',
      'Not set',
      'Not set',
    ]);
  });
});

describe('RecordLayout', () => {
  it('shows both columns', () => {
    render(<RecordLayout left={<p>Details here</p>} right={<p>Timeline here</p>} />);
    expect(screen.getByText('Details here')).toBeInTheDocument();
    expect(screen.getByText('Timeline here')).toBeInTheDocument();
  });
});
