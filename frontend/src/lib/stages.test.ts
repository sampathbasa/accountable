import { describe, expect, it } from 'vitest';

import { OPEN_STAGES, STAGE_COLORS, STAGE_LABELS, STAGES, USUAL_PROBABILITY } from './stages';

describe('stages', () => {
  it('are in order with labels', () => {
    expect(STAGES).toEqual(['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']);
    expect(STAGES.map((s) => STAGE_LABELS[s])).toEqual([
      'New',
      'Qualified',
      'Proposal',
      'Negotiation',
      'Won',
      'Lost',
    ]);
    expect(OPEN_STAGES).toEqual(['new', 'qualified', 'proposal', 'negotiation']);
  });

  it('have usual probabilities', () => {
    expect(STAGES.map((s) => USUAL_PROBABILITY[s])).toEqual([10, 25, 50, 75, 100, 0]);
  });

  it('use the brand colors', () => {
    expect(STAGES.map((s) => STAGE_COLORS[s].solid)).toEqual([
      '#06D6A0',
      '#FFC145',
      '#F78C6B',
      '#0E789A',
      '#073B4C',
      '#9DB0B6',
    ]);
    expect(STAGES.map((s) => STAGE_COLORS[s].badgeText)).toEqual([
      '#037E5E',
      '#8C6A25',
      '#A35C46',
      '#0E789A',
      '#FFFFFF',
      '#073B4C',
    ]);
    expect(STAGE_COLORS.negotiation.solidText).toBe('#FFFFFF');
  });
});
