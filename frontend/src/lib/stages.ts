// Stage data (docs/changes/mvp/plan.md 2.3.3) and colors (docs/spec.md 2.1).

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

/** Each stage's colors are tokens in styles/tokens.css, so they follow the mode. */
function stageColors(stage: Stage): StageColors {
  return {
    solid: `var(--stage-${stage}-solid)`,
    solidText: `var(--stage-${stage}-solid-text)`,
    badge: `var(--stage-${stage}-badge)`,
    badgeText: `var(--stage-${stage}-badge-text)`,
  };
}

export const STAGE_COLORS = Object.fromEntries(
  STAGES.map((stage) => [stage, stageColors(stage)]),
) as Record<Stage, StageColors>;

export function isStage(value: unknown): value is Stage {
  return typeof value === 'string' && (STAGES as readonly string[]).includes(value);
}

export function isOpenStage(stage: Stage): boolean {
  return OPEN_STAGES.includes(stage);
}
