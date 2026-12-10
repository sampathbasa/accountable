import type { ContactStatus } from '../api/types';
import { STAGE_COLORS, STAGE_LABELS, type Stage } from '../lib/stages';
import styles from './Badge.module.css';

interface BadgeProps {
  background: string;
  color: string;
  children: React.ReactNode;
  mono?: boolean;
  title?: string;
}

export function Badge({ background, color, children, mono, title }: BadgeProps) {
  return (
    <span
      className={`${styles.badge} ${mono ? styles.mono : ''}`}
      style={{ background, color }}
      title={title}
    >
      {children}
    </span>
  );
}

export function StageBadge({ stage }: { stage: Stage }) {
  const c = STAGE_COLORS[stage];
  return (
    <Badge background={c.badge} color={c.badgeText}>
      {STAGE_LABELS[stage]}
    </Badge>
  );
}

export function ProbabilityPill({ stage, probability }: { stage: Stage; probability: number }) {
  const c = STAGE_COLORS[stage];
  return (
    <Badge background={c.badge} color={c.badgeText} mono title="Probability of closing">
      {probability}%
    </Badge>
  );
}

export const STATUS_LABELS: Record<ContactStatus, string> = {
  lead: 'Lead',
  qualified: 'Qualified',
  customer: 'Customer',
};

const STATUS_COLORS: Record<ContactStatus, [string, string]> = {
  lead: [STAGE_COLORS.qualified.badge, STAGE_COLORS.qualified.badgeText],
  qualified: [STAGE_COLORS.negotiation.badge, STAGE_COLORS.negotiation.badgeText],
  customer: [STAGE_COLORS.new.badge, STAGE_COLORS.new.badgeText],
};

export function StatusBadge({ status }: { status: ContactStatus }) {
  const [background, color] = STATUS_COLORS[status];
  return (
    <Badge background={background} color={color}>
      {STATUS_LABELS[status]}
    </Badge>
  );
}

export function LateBadge() {
  return (
    <Badge background="var(--late-bg)" color="var(--late-text)">
      Late
    </Badge>
  );
}
