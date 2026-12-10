// Stage data (plan 2.3.3) and colors (plan 2.5.2).

export const STAGES = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'] as const;
export type Stage = (typeof STAGES)[number];

export const OPEN_STAGES: readonly Stage[] = ['new', 'qualified', 'proposal', 'negotiation'];
export const CLOSED_STAGES: readonly Stage[] = ['won', 'lost'];
export const FUNNEL_STAGES: readonly Stage[] = [
  'new',
  'qualified',
  'proposal',
  'negotiation',
  'won',
];

export const STAGE_LABELS: Record<Stage, string> = {
  new: 'New',
  qualified: 'Qualified',
  proposal: 'Proposal',
  negotiation: 'Negotiation',
  won: 'Won',
  lost: 'Lost',
};

export const USUAL_PROBABILITY: Record<Stage, number> = {
  new: 10,
  qualified: 25,
  proposal: 50,
  negotiation: 75,
  won: 100,
  lost: 0,
};

export interface StageColors {
  /** Solid block: ribbon, funnel, column header. */
  solid: string;
  solidText: string;
  /** Badge and probability pill. */
  badge: string;
  badgeText: string;
}

export const STAGE_COLORS: Record<Stage, StageColors> = {
  new: {
    solid: '#06D6A0',
    solidText: '#073B4C',
    badge: 'rgba(6, 214, 160, 0.2)',
    badgeText: '#037E5E',
  },
  qualified: {
    solid: '#FFC145',
    solidText: '#073B4C',
    badge: 'rgba(255, 193, 69, 0.25)',
    badgeText: '#8C6A25',
  },
  proposal: {
    solid: '#F78C6B',
    solidText: '#073B4C',
    badge: 'rgba(247, 140, 107, 0.2)',
    badgeText: '#A35C46',
  },
  negotiation: {
    solid: '#0E789A',
    solidText: '#FFFFFF',
    badge: 'rgba(17, 138, 178, 0.15)',
    badgeText: '#0E789A',
  },
  won: { solid: '#073B4C', solidText: '#FFFFFF', badge: '#073B4C', badgeText: '#FFFFFF' },
  lost: {
    solid: '#9DB0B6',
    solidText: '#073B4C',
    badge: 'rgba(157, 176, 182, 0.25)',
    badgeText: '#073B4C',
  },
};

export function isStage(value: unknown): value is Stage {
  return typeof value === 'string' && (STAGES as readonly string[]).includes(value);
}

export function isOpenStage(stage: Stage): boolean {
  return OPEN_STAGES.includes(stage);
}
