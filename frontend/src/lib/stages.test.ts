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

  it('each use their own color tokens, so they follow the mode', () => {
    for (const stage of STAGES) {
      expect(STAGE_COLORS[stage]).toEqual({
        solid: `var(--stage-${stage}-solid)`,
        solidText: `var(--stage-${stage}-solid-text)`,
        badge: `var(--stage-${stage}-badge)`,
        badgeText: `var(--stage-${stage}-badge-text)`,
      });
    }
  });
});
