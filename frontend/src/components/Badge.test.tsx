import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { LateBadge, ProbabilityPill, StageBadge, StatusBadge } from './Badge';

describe('StageBadge', () => {
  it.each([
    ['new', 'New'],
    ['qualified', 'Qualified'],
    ['proposal', 'Proposal'],
    ['negotiation', 'Negotiation'],
    ['won', 'Won'],
    ['lost', 'Lost'],
  ] as const)('names the %s stage', (stage, label) => {
    render(<StageBadge stage={stage} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });
});

describe('ProbabilityPill', () => {
  it('shows the probability and says what it is', () => {
    render(<ProbabilityPill stage="proposal" probability={40} />);
    expect(screen.getByText('40%')).toHaveAttribute('title', 'Probability of closing');
  });
});

describe('StatusBadge', () => {
  it.each([
    ['lead', 'Lead'],
    ['qualified', 'Qualified'],
    ['customer', 'Customer'],
  ] as const)('names the %s status', (status, label) => {
    render(<StatusBadge status={status} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });
});

describe('LateBadge', () => {
  it('says late', () => {
    render(<LateBadge />);
    expect(screen.getByText('Late')).toBeInTheDocument();
  });
});
